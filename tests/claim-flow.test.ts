import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import {
  addUser,
  ADMIN_ID,
  db,
  emails,
  jsonRequest,
  loadModule,
  reset,
  signIn,
  silenceLogs
} from "./helpers/server";

const review = loadModule<{
  PATCH: (
    request: Request,
    context: { params: Promise<{ claimId: string }> }
  ) => Promise<Response>;
}>("app/api/admin/business-claims/[claimId]/route.ts");
const freeMonths = loadModule<{
  GET: (request: Request) => Promise<Response>;
}>("app/api/cron/manage-free-months/route.ts");

type Business = {
  id: string;
  user_id: string | null;
  plan: string;
  subscription_status: string | null;
  current_period_end: string | null;
  stripe_subscription_id: string | null;
};
type Claim = { id: string; status: string; rejection_reason: string | null };

const CLAIMANT = "00000000-0000-4000-8000-000000000001";
const RIVAL = "00000000-0000-4000-8000-000000000002";
const DAY = 24 * 60 * 60 * 1000;

silenceLogs();

beforeEach(() => {
  reset();
  addUser(CLAIMANT, "dono@exemplo.pt");
  addUser(RIVAL, "rival@exemplo.pt");
  signIn(ADMIN_ID);
});

function addBusiness(changes: Partial<Business> = {}) {
  const id = changes.id ?? "loja";
  db.add("businesses", {
    id,
    user_id: ADMIN_ID,
    name: "Loja de Teste",
    slug: id,
    plan: "free",
    subscription_status: null,
    current_period_end: null,
    cancel_at_period_end: false,
    stripe_subscription_id: null,
    ...changes
  });
}

function addClaim(id = "pedido", userId = CLAIMANT, owner = ADMIN_ID) {
  db.add("business_claims", {
    id,
    business_id: "loja",
    claimant_user_id: userId,
    current_owner_user_id: owner,
    status: "pending",
    rejection_reason: null
  });
}

function getBusiness(id = "loja") {
  return db.rows<Business>("businesses").find((row) => row.id === id)!;
}

function getClaim(id = "pedido") {
  return db.rows<Claim>("business_claims").find((row) => row.id === id)!;
}

function decide(body: unknown, claimId = "pedido") {
  return review.PATCH(jsonRequest(body, "PATCH"), {
    params: Promise.resolve({ claimId })
  });
}

function runFreeMonths(secret = "cron") {
  return freeMonths.GET(
    new Request("https://exemplo.pt/api/cron/manage-free-months", {
      headers: { authorization: `Bearer ${secret}` }
    })
  );
}

function inDays(days: number) {
  return new Date(Date.now() + days * DAY).toISOString();
}

test("aprovar entrega a ficha a quem pediu, com 30 dias de Destaque", async () => {
  addBusiness();
  addBusiness({ id: "outra" });
  addClaim();

  assert.equal((await decide({ action: "approve" })).status, 200);

  const business = getBusiness();
  assert.equal(business.user_id, CLAIMANT);
  assert.equal(business.plan, "featured");
  assert.equal(business.subscription_status, "free_month");
  const days = (Date.parse(business.current_period_end!) - Date.now()) / DAY;
  assert.ok(days > 29.9 && days <= 30);
  assert.equal(getClaim().status, "approved");
  assert.equal(getBusiness("outra").user_id, ADMIN_ID);
  assert.deepEqual(
    emails.map(({ to }) => to),
    ["dono@exemplo.pt"]
  );
});

test("os outros pedidos para a mesma ficha são recusados e avisados", async () => {
  addBusiness();
  addClaim();
  addClaim("pedido-rival", RIVAL);

  await decide({ action: "approve" });

  assert.equal(getBusiness().user_id, CLAIMANT);
  assert.equal(getClaim("pedido-rival").status, "rejected");
  assert.deepEqual(emails.map(({ to }) => to).sort(), [
    "dono@exemplo.pt",
    "rival@exemplo.pt"
  ]);
});

test("o mesmo pedido não pode ser decidido duas vezes", async () => {
  addBusiness();
  addClaim();

  await decide({ action: "approve" });
  const end = getBusiness().current_period_end;

  assert.equal((await decide({ action: "approve" })).status, 409);
  assert.equal(getBusiness().current_period_end, end);
  assert.equal(emails.length, 1);
});

test("quem já teve o mês grátis não recebe outro", async () => {
  addBusiness({ subscription_status: "free_month_ended" });
  addClaim();

  assert.equal((await decide({ action: "approve" })).status, 200);
  assert.equal(getBusiness().user_id, CLAIMANT);
  assert.equal(getBusiness().plan, "free");
});

test("recusar não muda o dono e explica o motivo", async () => {
  addBusiness();
  addClaim();

  const response = await decide({
    action: "reject",
    rejectionReason: "Não conseguimos confirmar a ligação ao negócio."
  });

  assert.equal(response.status, 200);
  assert.equal(getBusiness().user_id, ADMIN_ID);
  assert.equal(getBusiness().plan, "free");
  assert.equal(getClaim().status, "rejected");
  assert.match(emails[0].html, /confirmar a ligação/);
});

test("só a administração decide pedidos", async () => {
  addBusiness();
  addClaim();

  signIn(CLAIMANT);
  assert.equal((await decide({ action: "approve" })).status, 403);
  signIn(null);
  assert.equal((await decide({ action: "approve" })).status, 401);
  assert.equal(getBusiness().user_id, ADMIN_ID);
});

test("um negócio de outro cliente nunca é transferido", async () => {
  addBusiness({ user_id: RIVAL });
  // Um pedido antigo, de quando a ficha ainda era da Montra, e outro forjado.
  addClaim("antigo");
  addClaim("forjado", CLAIMANT, RIVAL);

  for (const id of ["antigo", "forjado"]) {
    assert.equal((await decide({ action: "approve" }, id)).status, 409);
  }
  assert.equal(getBusiness().user_id, RIVAL);
});

test("no fim, só os meses grátis acabados voltam ao Gratuito", async () => {
  const freeMonth = {
    user_id: CLAIMANT,
    plan: "featured",
    subscription_status: "free_month"
  };
  addBusiness({
    ...freeMonth,
    id: "acabado",
    current_period_end: inDays(-1)
  });
  addBusiness({ ...freeMonth, id: "a-meio", current_period_end: inDays(15) });
  addBusiness({
    ...freeMonth,
    id: "pago",
    subscription_status: "active",
    stripe_subscription_id: "sub_1",
    current_period_end: inDays(-1)
  });
  addBusiness({
    ...freeMonth,
    id: "oferecido-a-mao",
    subscription_status: null
  });

  assert.equal((await runFreeMonths()).status, 200);

  assert.equal(getBusiness("acabado").plan, "free");
  assert.equal(
    getBusiness("acabado").subscription_status,
    "free_month_ended"
  );
  for (const id of ["a-meio", "pago", "oferecido-a-mao"]) {
    assert.equal(getBusiness(id).plan, "featured", id);
  }
  assert.equal(emails.length, 0);
});

test("o aviso do fim sai uma só vez, mesmo com a tarefa diária", async () => {
  addBusiness({
    user_id: CLAIMANT,
    plan: "featured",
    subscription_status: "free_month",
    current_period_end: inDays(3)
  });

  await runFreeMonths();
  await runFreeMonths();

  assert.equal(getBusiness().plan, "featured");
  assert.deepEqual(
    emails.map(({ to }) => to),
    ["dono@exemplo.pt"]
  );
});

test("sem o segredo, ninguém corre a tarefa dos meses grátis", async () => {
  addBusiness({
    plan: "featured",
    subscription_status: "free_month",
    current_period_end: inDays(-1)
  });

  assert.equal((await runFreeMonths("errado")).status, 401);
  assert.equal(getBusiness().plan, "featured");
});
