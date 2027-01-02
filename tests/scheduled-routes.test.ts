import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import type { SocialPost } from "../lib/social/post";
import {
  addUser,
  ADMIN_ID,
  db,
  emails,
  failNextEmail,
  files,
  getRequest,
  jsonRequest,
  loadModule,
  mockSite,
  reset,
  signIn,
  silenceLogs
} from "./helpers/server";

type Cron = { GET: (request: Request) => Promise<Response> };

const cleanup = loadModule<Cron>(
  "app/api/cron/cleanup-orphan-draft-images/route.ts"
);
const social = loadModule<Cron>("app/api/cron/publish-social-posts/route.ts");
const weekly = loadModule<Cron>("app/api/cron/send-weekly-summary/route.ts");
const agenda = loadModule<Cron>("app/api/cron/sync-town-events/route.ts");
const reports = loadModule<{ POST: (request: Request) => Promise<Response> }>(
  "app/api/cron/send-monthly-free-business-reports/route.ts"
);
const { SOCIAL_POSTS } = loadModule<{ SOCIAL_POSTS: SocialPost[] }>(
  "terra/posts.ts"
);
const { TERRA } = loadModule<{ TERRA: { council: { url: string } } }>(
  "lib/terra.ts"
);

const OWNER = "00000000-0000-4000-8000-000000000001";
const HOUR = 60 * 60 * 1000;
const META = "https://graph.facebook.com";

silenceLogs();

beforeEach(() => {
  reset();
  delete process.env.META_ACCESS_TOKEN;
  addUser(OWNER, "dono@exemplo.pt");
});

const run = async (cron: Cron, query = "", secret = "cron") => {
  const response = await cron.GET(
    getRequest(`/api/cron${query}`, `Bearer ${secret}`)
  );
  return { status: response.status, body: await response.json() };
};
const hoursAgo = (hours: number) =>
  new Date(Date.now() - hours * HOUR).toISOString();

test("sem o segredo, nenhuma tarefa corre", async () => {
  for (const cron of [cleanup, social, weekly, agenda]) {
    assert.equal((await run(cron, "", "errado")).status, 401);
  }
  assert.equal(emails.length, 0);
});

function addUpload(id: string, draft: string, changes = {}) {
  const path = `drafts/${draft}/images/${id}.webp`;
  files.add(path);
  db.add("business_draft_images", {
    id,
    draft_id: draft,
    path,
    created_at: hoursAgo(48),
    finalized_at: null,
    ...changes
  });
}

test("a limpeza só apaga imagens já publicadas ou sem rascunho, ao fim de um dia", async () => {
  db.add("business_drafts", { id: "aberto", user_id: OWNER });
  addUpload("por-publicar", "aberto");
  addUpload("publicada", "aberto", { finalized_at: hoursAgo(25) });
  addUpload("publicada-agora", "aberto", { finalized_at: hoursAgo(1) });
  addUpload("perdida", "apagado");
  addUpload("perdida-agora", "apagado", { created_at: hoursAgo(1) });
  files.add("businesses/loja/images/1.webp");

  const { status, body } = await run(cleanup);
  assert.equal(status, 200);
  assert.equal(body.deletedRows, 2);
  assert.deepEqual(
    db.rows<{ id: string }>("business_draft_images").map(({ id }) => id),
    ["por-publicar", "publicada-agora", "perdida-agora"]
  );
  assert.equal(files.size, 4);
  assert.ok(files.has("businesses/loja/images/1.webp"));

  assert.equal((await run(cleanup)).body.deletedRows, 0);
});

test("se não conseguir ver os rascunhos, a limpeza não apaga nada", async () => {
  addUpload("perdida", "apagado");
  for (const table of ["business_draft_images", "business_drafts"]) {
    db.failNext("GET", table);
    assert.equal((await run(cleanup)).status, 500, table);
  }
  assert.equal(files.size, 1);

  // Os ficheiros já saíram: a tentativa seguinte apaga só o registo.
  db.failNext("DELETE", "business_draft_images");
  assert.equal((await run(cleanup)).status, 500);
  assert.equal((await run(cleanup)).body.deletedRows, 1);
});

/** A Meta de teste: guarda o que foi publicado em cada rede. */
function mockMeta({ failInstagram = false } = {}) {
  process.env.META_ACCESS_TOKEN = "token";
  const state = {
    failInstagram,
    facebook: [] as { message: string }[],
    instagram: [] as { caption: string }[]
  };
  let prepared = "";
  mockSite(META, async (request) => {
    const path = new URL(request.url).pathname.replace("/v27.0/", "");
    const isPost = request.method === "POST";
    const params = new URLSearchParams(isPost ? await request.text() : "");
    if (path === "me/accounts") {
      return Response.json({
        data: [
          {
            id: "pagina",
            access_token: "token-da-pagina",
            instagram_business_account: { id: "conta" }
          }
        ]
      });
    }
    if (path === "me/permissions") return Response.json({ data: [] });
    if (path === "pagina/published_posts") {
      return Response.json({ data: state.facebook });
    }
    if (path === "pagina/photos") {
      state.facebook.push({ message: params.get("caption")! });
      return Response.json({ id: "1" });
    }
    if (state.failInstagram) {
      return Response.json({ error: { message: "em baixo" } }, { status: 500 });
    }
    if (path === "conta/media" && isPost) {
      prepared = params.get("caption")!;
      return Response.json({ id: "imagem" });
    }
    if (path === "conta/media") {
      return Response.json({ data: state.instagram });
    }
    if (path === "conta/media_publish") {
      state.instagram.push({ caption: prepared });
      return Response.json({ id: "2" });
    }
    return Response.json({ status_code: "FINISHED" });
  });
  return state;
}

const plainPost = SOCIAL_POSTS.find((post) => post.approved && !post.business);
const businessPost = SOCIAL_POSTS.find(
  (post) => post.approved && post.business && post.image.photo
);
const onDay = (post: SocialPost) => ({
  apis: ["Date" as const],
  now: new Date(`${post.date}T18:00:00Z`)
});

test(
  "uma publicação aprovada sai uma só vez, e repetir só faz o que falhou",
  { skip: !plainPost },
  async (context) => {
    context.mock.timers.enable(onDay(plainPost!));
    const meta = mockMeta({ failInstagram: true });

    const first = await run(social);
    assert.equal(first.status, 500);
    assert.equal(first.body.facebook, "publicado");
    assert.equal(first.body.instagram, "falhou");

    meta.failInstagram = false;
    const second = await run(social);
    assert.equal(second.status, 200);
    assert.equal(second.body.facebook, "já estava publicado");
    assert.equal(second.body.instagram, "publicado");

    await run(social);
    assert.equal(meta.facebook.length, 1);
    assert.equal(meta.instagram.length, 1);
  }
);

test(
  "sem a fotografia na ficha, o negócio não é publicado",
  { skip: !businessPost },
  async (context) => {
    context.mock.timers.enable(onDay(businessPost!));
    const meta = mockMeta();
    const shop = {
      id: "loja",
      slug: businessPost!.business!.slug,
      user_id: OWNER,
      is_visible: true
    };
    db.add("businesses", shop);

    assert.ok((await run(social)).body.skipped);
    db.add("business_images", {
      business_id: "loja",
      url: businessPost!.image.photo
    });
    db.failNext("GET", "businesses");
    assert.equal((await run(social)).status, 500);
    assert.equal(meta.facebook.length, 0);

    assert.equal((await run(social)).status, 200);
    assert.equal(meta.facebook.length, 1);
    assert.doesNotMatch(meta.facebook[0].message, /É o dono\?/);
  }
);

test("sem ligação à Meta, nada sai, e uma ligação estragada dá erro", async (context) => {
  context.mock.timers.enable({
    apis: ["Date"],
    now: new Date("2020-01-01T18:00:00Z")
  });
  assert.ok((await run(social)).body.skipped);

  const meta = mockMeta();
  assert.equal((await run(social)).status, 500);
  assert.equal(meta.facebook.length, 0);
});

test("o resumo da semana conta o que aconteceu e vai só para a Montra", async (context) => {
  context.mock.timers.enable({
    apis: ["Date"],
    now: new Date("2027-01-11T08:00:00Z")
  });
  const during = "2027-01-06T12:00:00Z";
  db.add("businesses", {
    id: "loja",
    name: "Loja Nova",
    user_id: OWNER,
    plan: "premium",
    stripe_subscription_id: "sub_1",
    subscription_status: "active",
    created_at: during
  });
  db.add("business_claims", {
    business_id: "loja",
    status: "pending",
    created_at: during
  });
  db.add(
    "transactional_email_deliveries",
    {
      business_id: "loja",
      email_type: "plan_activated:premium:sub_1",
      sent_at: during
    },
    { business_id: "loja", email_type: "welcome", sent_at: during }
  );

  const { summary } = (await run(weekly, "?dryRun=true")).body;
  assert.equal(emails.length, 0);
  assert.deepEqual(summary.newOwnerBusinesses, ["Loja Nova"]);
  assert.deepEqual(summary.activatedPlans, ["Loja Nova – Premium"]);
  assert.equal(summary.payingBusinesses, 1);
  assert.equal(summary.pendingClaims, 1);

  assert.equal((await run(weekly)).body.week, "2027-01-04");
  assert.equal(emails.length, 1);
  assert.match(emails[0].html, /Loja Nova/);
});

test("o resumo da semana nunca sai com números em falta", async () => {
  db.failNext("GET", "business_events");
  assert.equal((await run(weekly)).status, 500);
  assert.equal(emails.length, 0);

  failNextEmail();
  assert.equal((await run(weekly)).status, 500);
  assert.equal((await run(weekly)).status, 200);
});

const EVENTS = ["feira", "concerto"].map((slug) => ({
  title: slug,
  source_guid: `${TERRA.council.url}/eventos/${slug}`,
  sourceGuid: `${TERRA.council.url}/eventos/${slug}`,
  sourceUrl: `${TERRA.council.url}/eventos/${slug}`,
  descriptionHtml: "",
  descriptionText: "",
  eventDate: "2027-02-01T10:00:00.000Z",
  eventEndDate: "2027-02-01T10:00:00.000Z",
  categories: [],
  imageUrl: null,
  sourceName: "Câmara"
}));
const feed = (events: typeof EVENTS) =>
  `<rss><channel>${events
    .map(
      ({ title, sourceUrl }) =>
        `<item><title>${title}</title><link>${sourceUrl}</link><guid>${sourceUrl}</guid><pubDate>Mon, 01 Feb 2027 10:00:00 GMT</pubDate></item>`
    )
    .join("")}</channel></rss>`;

test("a agenda junta os eventos novos sem repetir nem apagar os antigos", async () => {
  const council = new URL(TERRA.council.url).origin;
  let response = () => new Response(feed(EVENTS));
  mockSite(council, () => response());

  assert.equal((await run(agenda)).body.synchronized, 2);
  assert.equal((await run(agenda)).body.synchronized, 2);
  assert.equal(db.rows("events").length, 2);

  response = () => new Response(feed([]));
  assert.equal((await run(agenda)).body.received, 0);
  response = () => new Response("em baixo", { status: 503 });
  assert.equal((await run(agenda)).status, 500);
  response = () => new Response(feed(EVENTS));
  for (const method of ["GET", "POST"] as const) {
    db.failNext(method, "events");
    assert.equal((await run(agenda)).status, 500, method);
  }
  assert.equal(db.rows("events").length, 2);
});

test("o relatório de teste vai só para a administração e não conta como enviado", async () => {
  for (const [id, user] of [
    ["da-montra", ADMIN_ID],
    ["alheia", OWNER]
  ]) {
    db.add("businesses", {
      id,
      user_id: user,
      name: id,
      slug: id,
      plan: "free",
      is_visible: true,
      is_24_hours: false
    });
  }
  const send = (businessId: string) =>
    reports.POST(jsonRequest({ businessId, email: "outra@exemplo.pt" }));

  assert.equal((await send("da-montra")).status, 401);
  signIn(OWNER);
  assert.equal((await send("alheia")).status, 401);
  signIn(ADMIN_ID);
  assert.equal((await send("")).status, 400);
  assert.equal((await send("nenhuma")).status, 404);
  assert.equal((await send("alheia")).status, 403);
  assert.equal(emails.length, 0);

  assert.equal((await send("da-montra")).status, 200);
  assert.deepEqual(
    emails.map(({ to }) => to),
    ["montra@exemplo.pt"]
  );
  assert.equal(db.rows("transactional_email_deliveries").length, 0);
});
