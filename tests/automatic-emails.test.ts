import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import {
  addUser,
  ADMIN_ID,
  db,
  emails,
  failNextEmail,
  loadModule,
  reset,
  silenceLogs
} from "./helpers/server";

type Cron = { GET: (request: Request) => Promise<Response> };

const reminders = loadModule<Cron>(
  "app/api/cron/send-incomplete-business-profile-reminders/route.ts"
);
const invitations = loadModule<Cron>(
  "app/api/cron/send-approved-listing-invitations/route.ts"
);
const { APPROVED_INVITATION_BATCHES } = loadModule<{
  APPROVED_INVITATION_BATCHES: { date: string; slugs: string[] }[];
}>("terra/invitations.ts");

const OWNER = "00000000-0000-4000-8000-000000000001";
const DAY = 24 * 60 * 60 * 1000;

silenceLogs();

beforeEach(() => {
  reset();
  addUser(OWNER, "dono@exemplo.pt");
});

function addBusiness(id: string, changes: Record<string, unknown> = {}) {
  db.add("businesses", {
    id,
    user_id: OWNER,
    name: id,
    slug: id,
    email: null,
    is_visible: true,
    plan: "free",
    description: null,
    logo_url: null,
    is_24_hours: false,
    stripe_subscription_id: null,
    subscription_status: null,
    created_at: new Date(Date.now() - 8 * DAY).toISOString(),
    ...changes
  });
}

async function run(cron: Cron, secret = "cron") {
  const response = await cron.GET(
    new Request("https://exemplo.pt/api/cron", {
      headers: { authorization: `Bearer ${secret}` }
    })
  );
  return { status: response.status, body: await response.json() };
}

/** Dois pedidos juntos: ambos leem o estado antes de o primeiro enviar. */
const atTheSameTime = <T>(action: () => Promise<T>) =>
  Promise.all([action(), action()]);

test("o lembrete diz só o que falta e sai uma só vez", async () => {
  addBusiness("loja", { description: "a".repeat(80), is_24_hours: true });
  db.add("business_images", { business_id: "loja" });

  const first = await run(reminders);
  assert.equal(first.status, 200);
  assert.equal(first.body.totals.sent, 1);
  assert.equal(emails.length, 1);
  assert.deepEqual([emails[0].to].flat(), ["dono@exemplo.pt"]);
  assert.match(emails[0].html, /50% completo/);
  for (const missing of ["Logótipo", "Serviços e preços", "Perguntas"]) {
    assert.match(emails[0].html, new RegExp(`<li>${missing}`));
  }
  for (const present of ["Uma descrição", "Fotografias", "Horário"]) {
    assert.doesNotMatch(emails[0].html, new RegExp(`<li>${present}`));
  }

  assert.equal((await run(reminders)).body.totals.alreadySent, 1);
  assert.equal(emails.length, 1);
});

test("o lembrete só vai a páginas visíveis, com dono e com uma semana", async () => {
  const daysAgo = (days: number) => ({
    created_at: new Date(Date.now() - days * DAY).toISOString()
  });
  addBusiness("recente", daysAgo(6));
  addBusiness("antiga", daysAgo(10));
  addBusiness("escondida", { is_visible: false });
  addBusiness("da-montra", { user_id: ADMIN_ID });

  assert.equal((await run(reminders)).body.totals.eligible, 0);
  assert.equal(emails.length, 0);
});

test("uma página completa não recebe o lembrete", async () => {
  addBusiness("loja", { description: "a".repeat(80), logo_url: "logo.webp" });
  for (const table of ["images", "hours", "services", "faqs"]) {
    db.add(`business_${table}`, { business_id: "loja" });
  }

  assert.equal((await run(reminders)).body.totals.complete, 1);
  assert.equal(emails.length, 0);
});

test("quem desligou os relatórios não recebe o lembrete", async () => {
  addUser(OWNER, "dono@exemplo.pt", {
    monthly_business_reports_unsubscribed: true
  });
  addBusiness("loja");

  assert.equal((await run(reminders)).body.totals.unsubscribed, 1);
  assert.equal(emails.length, 0);
});

test("um lembrete que falha não trava os outros e volta a ser tentado", async () => {
  addBusiness("um");
  addBusiness("dois");
  failNextEmail();

  const first = await run(reminders);
  assert.equal(first.status, 500);
  assert.equal(first.body.totals.failed, 1);
  assert.equal(first.body.totals.sent, 1);

  assert.equal((await run(reminders)).body.totals.sent, 1);
  assert.equal(emails.length, 2);
});

test("o lembrete não se repete se o registo falhar depois de sair", async () => {
  addBusiness("loja");
  db.failNext("PATCH", "transactional_email_deliveries");

  await run(reminders);
  await run(reminders);
  assert.equal(emails.length, 1);
});

test("duas tarefas ao mesmo tempo enviam um só lembrete", async () => {
  addBusiness("loja");

  await atTheSameTime(() => run(reminders));
  assert.equal(emails.length, 1);
});

test("sem o segredo, não sai nenhum email", async () => {
  addBusiness("loja");

  assert.equal((await run(reminders, "errado")).status, 401);
  assert.equal((await run(invitations, "errado")).status, 401);
  assert.equal(emails.length, 0);
});

test(
  "o convite sai só às fichas aprovadas e ainda sem dono, uma única vez",
  { skip: APPROVED_INVITATION_BATCHES.length === 0 },
  async (context) => {
    const [{ date, slugs }] = APPROVED_INVITATION_BATCHES;
    const [approved, claimed, hidden] = slugs;
    context.mock.timers.enable({
      apis: ["Date"],
      now: new Date(`${date}T12:00:00Z`)
    });
    const listing = { user_id: ADMIN_ID, email: "geral@exemplo.pt" };
    addBusiness(approved, listing);
    addBusiness(claimed, { ...listing, user_id: OWNER });
    addBusiness(hidden, { ...listing, is_visible: false });
    addBusiness("por-aprovar", listing);

    const [first, second] = await atTheSameTime(() => run(invitations));
    assert.deepEqual(
      [...first.body.sent, ...second.body.sent],
      [approved]
    );
    assert.equal(emails.length, 1);
    assert.deepEqual((await run(invitations)).body.alreadySent, [approved]);

    context.mock.timers.setTime(Date.parse(`${date}T12:00:00Z`) - 30 * DAY);
    assert.ok((await run(invitations)).body.skipped);
    assert.equal(emails.length, 1);
  }
);

type Sender = (params: unknown) => Promise<unknown>;

const details = {
  userId: OWNER,
  businessId: "loja",
  email: "dono@exemplo.pt",
  businessName: "Loja",
  businessSlug: "loja",
  plan: "featured"
};

const SENDERS: [string, Record<string, unknown>][] = [
  ["sendWelcomeEmailOnce", { userId: OWNER, email: "dono@exemplo.pt" }],
  ["sendBusinessPublishedEmailOnce", details],
  ["sendNewBusinessNotificationEmailOnce", details],
  ["sendBusinessListingInvitationEmailOnce", details],
  [
    "sendSubscriptionCancellationScheduledEmailOnce",
    { ...details, currentPeriodEnd: "2027-02-01T00:00:00Z" }
  ],
  ["sendSubscriptionCancelledEmailOnce", { ...details, paymentFailed: false }],
  [
    "sendBusinessClaimApprovedEmailOnce",
    {
      ...details,
      claimId: "pedido",
      claimantUserId: OWNER,
      freeMonthEndsAt: null
    }
  ]
];

for (const [name, params] of SENDERS) {
  test(`${name}: um só email, mesmo com pedidos juntos, e repete se falhar`, async () => {
    const send = loadModule<Record<string, Sender>>(`lib/resend/${name}.ts`)[
      name
    ];
    addBusiness("loja");
    db.add("profiles", { id: OWNER, welcome_email_sent_at: null });

    failNextEmail();
    await assert.rejects(send(params));
    assert.equal(emails.length, 0);

    await atTheSameTime(() => send(params));
    assert.equal(emails.length, 1);
    assert.deepEqual(await send(params), { sent: false, alreadySent: true });
    assert.equal(emails.length, 1);
  });
}
