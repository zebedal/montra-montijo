import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import { EMPTY_SERVICE_REQUEST } from "../lib/service-request";
import { createEmailToken } from "../lib/service-request-access";
import {
  addUser,
  ADMIN_ID,
  db,
  emails,
  failNextEmail,
  finishAfterResponse,
  getRequest,
  loadModule,
  reset,
  signIn,
  silenceLogs
} from "./helpers/server";

type Post = { POST: (request: Request) => Promise<Response> };
type Cron = { GET: (request: Request) => Promise<Response> };
type Row = Record<string, unknown>;

const create = loadModule<Post>("app/api/service-requests/route.ts");
const business = loadModule<Post>("app/api/service-requests/business/route.ts");
const tracking = loadModule<Post>("app/api/service-requests/tracking/route.ts");
const purge = loadModule<Cron>("app/api/cron/purge-service-requests/route.ts");
const due = loadModule<Cron>(
  "app/api/cron/send-service-request-emails/route.ts"
);

const OWNER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const OWNED = "00000000-0000-4000-8000-0000000000b1";
const UNOWNED = "00000000-0000-4000-8000-0000000000b2";
const HOUR = 3_600_000;

silenceLogs();

/** O site público com os pedidos já lançados. Os emails ficam na memória. */
function launch() {
  Object.assign(process.env, {
    VERCEL_ENV: "production",
    SERVICE_REQUESTS_ENABLED: "true"
  });
}

/** O essencial de `create_service_request`, sem os limites. */
function saveRequest({ p_request, p_recipients }: Row) {
  const { requester_email, ...request } = p_request as Row;
  const id = crypto.randomUUID();
  db.add("service_requests", {
    ...request,
    id,
    requester_email: requester_email || null,
    closed_at: null,
    created_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 720 * HOUR).toISOString()
  });
  (p_recipients as Row[]).forEach((recipient) =>
    db.add("service_request_recipients", {
      ...recipient,
      id: crypto.randomUUID(),
      request_id: id,
      seen_at: null,
      response: null,
      message: "",
      responded_at: null,
      chosen_at: null
    })
  );
  return id;
}

beforeEach(() => {
  reset();
  delete process.env.VERCEL_ENV;
  delete process.env.SERVICE_REQUESTS_ENABLED;
  addUser(OWNER, "dono@exemplo.pt");
  addUser(OTHER, "outra@exemplo.pt");
  db.functions.create_service_request = saveRequest;
  db.add("categories", { id: 1, slug: "limpezas" }, { id: 2, slug: "cafes" });
  const shared = { city: "Montijo", phone: "210000000", is_visible: true };
  db.add(
    "businesses",
    { ...shared, id: OWNED, name: "Limpa", slug: "limpa", category_id: 1, user_id: OWNER },
    { ...shared, id: UNOWNED, name: "Brilha", slug: "brilha", category_id: 1, user_id: ADMIN_ID },
    { ...shared, id: crypto.randomUUID(), name: "Café", slug: "cafe", category_id: 2, user_id: OTHER }
  );
});

const draft = {
  ...EMPTY_SERVICE_REQUEST,
  service: "limpezas",
  locality: "Montijo",
  timing: "this_week",
  name: "Ana",
  phone: "912345678",
  email: "ana@exemplo.pt"
};

async function send(route: Post, body: unknown, origin = "https://exemplo.pt") {
  const response = await route.POST(
    new Request("https://exemplo.pt/api/service-requests", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json", host: "exemplo.pt", origin }
    })
  );
  await finishAfterResponse();
  return { status: response.status, body: (await response.json()) as Row };
}

const ask = (changes: Row = {}, options: Row = {}) =>
  send(create, {
    draft: { ...draft, ...changes },
    excluded: [],
    includesUnowned: false,
    website: "",
    ...options
  });
const run = async (cron: Cron, secret = "cron") => {
  const response = await cron.GET(getRequest("/api/cron", `Bearer ${secret}`));
  return { status: response.status, body: (await response.json()) as Row };
};
const requests = () => db.rows<Row>("service_requests");
const recipients = () => db.rows<Row>("service_request_recipients");
const sentTo = (address: string) =>
  emails.filter(({ to }) => [to].flat().includes(address)).length;
const emailToken = (kind: "request" | "recipient", id: unknown) =>
  createEmailToken(kind, String(id), "service");
const age = (hours: number) => {
  requests()[0].created_at = new Date(Date.now() - hours * HOUR).toISOString();
};

test("no site público, os pedidos continuam escondidos", async () => {
  process.env.VERCEL_ENV = "production";
  assert.equal((await ask()).status, 404);
  const token = "a".repeat(43);
  for (const route of [business, tracking]) {
    assert.equal((await send(route, { token, action: "read" })).status, 404);
  }
  assert.equal(requests().length, 0);
});

test("outro site não pode usar as rotas dos pedidos", async () => {
  for (const route of [create, business, tracking]) {
    assert.equal((await send(route, {}, "https://outro.pt")).status, 403);
  }
});

test("o pedido segue só para os negócios do serviço que têm dono", async () => {
  const { status, body } = await ask();
  assert.equal(status, 200);
  assert.ok(body.token && body.testBusinessToken);
  assert.deepEqual(recipients().map((row) => row.business_id), [OWNED]);
  // Fora do site público, nunca sai nenhum email.
  assert.equal(requests()[0].is_test, true);
  assert.equal(emails.length, 0);
});

test("no site público, avisa o negócio e quem pediu", async () => {
  launch();
  // Pedir para incluir os negócios sem dono só conta na versão de teste.
  const { body } = await ask({}, { includesUnowned: true });
  assert.deepEqual(recipients().map((row) => row.business_id), [OWNED]);
  assert.equal(body.testBusinessToken, undefined);
  assert.equal(sentTo("dono@exemplo.pt"), 1);
  assert.equal(sentTo("ana@exemplo.pt"), 1);
  assert.equal(emails.length, 2);
});

test("um pedido incompleto, de um robô ou sem negócios não fica gravado", async () => {
  assert.equal((await ask({ phone: "1" })).status, 400);
  assert.equal((await ask({ photo: "data:image/jpeg;base64,AAAA" })).status, 400);
  assert.equal((await ask({}, { inventado: true })).status, 400);
  assert.equal((await ask({}, { excluded: [OWNED] })).status, 409);
  const robot = await ask({}, { website: "https://spam.pt" });
  assert.equal(robot.status, 200);
  assert.equal(requests().length, 0);
});

test("uma falha a gravar é explicada e deixa tentar outra vez", async () => {
  db.failNext("GET", "businesses");
  assert.equal((await ask()).status, 503);
  db.failNext("POST", "rpc/create_service_request");
  const failed = await ask();
  assert.equal(failed.status, 500);
  assert.ok(!JSON.stringify(failed.body).includes("simulada"));
  assert.equal((await ask()).status, 200);
});

test("quem já fez demasiados pedidos é avisado", async () => {
  db.functions.create_service_request = () =>
    Response.json({ code: "P0001", message: "rate_limited" }, { status: 400 });
  assert.equal((await ask()).status, 429);
});

test("se o email falhar, o pedido fica e a tarefa envia depois", async () => {
  launch();
  failNextEmail();
  assert.equal((await ask()).status, 200);
  assert.equal(emails.length, 0);

  age(1);
  assert.deepEqual(await run(due), {
    status: 200,
    body: { success: true, sent: 2, failed: 0 }
  });
  assert.equal((await run(due)).body.sent, 0);
  assert.equal(emails.length, 2);
});

test("o negócio vê o telefone só depois de o pedir", async () => {
  const token = (await ask()).body.testBusinessToken;
  const first = await send(business, { token, action: "read" });
  assert.equal(first.status, 200);
  assert.equal(first.body.phone, null);
  assert.ok(!JSON.stringify(first.body).includes("ana@exemplo.pt"));

  const seen = await send(business, { token, action: "see_contact" });
  assert.equal(String(seen.body.phone).replace(/\D/g, "").slice(-9), "912345678");
});

test("sem o código do email, só o dono do negócio abre o pedido", async () => {
  await ask();
  const input = { recipientId: recipients()[0].id, action: "read" };
  assert.equal((await send(business, input)).status, 404);
  signIn(OTHER);
  assert.equal((await send(business, input)).status, 404);
  signIn(OWNER);
  assert.equal((await send(business, input)).status, 200);
});

test("o código de um lado não abre o outro", async () => {
  const { token, testBusinessToken } = (await ask()).body;
  assert.equal((await send(business, { token, action: "read" })).status, 404);
  assert.equal(
    (await send(tracking, { token: testBusinessToken, action: "read" })).status,
    404
  );
});

test("a resposta avisa quem pediu uma só vez, mesmo repetida", async () => {
  launch();
  await ask({ contactMode: "choose" });
  emails.length = 0;
  const token = emailToken("recipient", recipients()[0].id);
  const respond = (message: string) =>
    send(business, { token, action: "respond", response: "interested", message });

  assert.equal((await respond("Veja www.outro.pt")).status, 400);
  assert.equal(recipients()[0].response, null);
  await Promise.all([respond("Posso ir amanhã"), respond("Posso ir amanhã")]);
  assert.equal(recipients()[0].response, "interested");
  assert.equal(sentTo("ana@exemplo.pt"), 1);
});

test("uma falha a guardar a resposta não a dá como guardada", async () => {
  const token = (await ask({ contactMode: "choose" })).body.testBusinessToken;
  const input = { token, action: "respond", response: "interested", message: "" };
  db.failNext("PATCH", "service_request_recipients");
  assert.equal((await send(business, input)).status, 500);
  assert.equal(recipients()[0].response, null);
  assert.equal((await send(business, input)).body.response, "interested");
});

test("quem pediu escolhe um interessado e só esse recebe o telefone", async () => {
  launch();
  await ask({ contactMode: "choose" });
  const recipient = recipients()[0];
  const token = emailToken("request", requests()[0].id);
  const choose = () =>
    send(tracking, { token, action: "choose", recipientId: recipient.id });

  // Ainda não mostrou interesse: escolhê-lo não faz nada.
  await choose();
  assert.equal(recipient.chosen_at, null);

  recipient.response = "interested";
  emails.length = 0;
  await Promise.all([choose(), choose()]);
  assert.ok(recipient.chosen_at);
  assert.equal(sentTo("dono@exemplo.pt"), 1);
  const view = await send(business, {
    token: emailToken("recipient", recipient.id),
    action: "read"
  });
  assert.ok(view.body.phone);
});

test("um pedido fechado deixa de mostrar dados ao negócio", async () => {
  const { token, testBusinessToken } = (await ask()).body;
  db.failNext("PATCH", "service_requests");
  assert.equal((await send(tracking, { token, action: "close" })).status, 500);
  assert.equal(requests()[0].closed_at, null);

  assert.equal((await send(tracking, { token, action: "close" })).status, 200);
  const closed = await send(business, {
    token: testBusinessToken,
    action: "see_contact"
  });
  assert.deepEqual(closed.body, { isClosed: true });
  const reopened = await send(tracking, { token, action: "reopen" });
  assert.equal(reopened.body.isClosed, false);
});

test("o email junta-se uma vez e não se troca pelo de outra pessoa", async () => {
  launch();
  const { token } = (await ask({ email: "" })).body;
  emails.length = 0;
  const add = (email: string) =>
    send(tracking, { token, action: "add_email", email });
  await add("ana@exemplo.pt");
  await add("outra@exemplo.pt");
  assert.equal(requests()[0].requester_email, "ana@exemplo.pt");
  assert.equal(sentTo("ana@exemplo.pt"), 1);
  assert.equal(sentTo("outra@exemplo.pt"), 0);
});

test("um pedido fora de prazo ou com código errado não abre", async () => {
  const { token } = (await ask()).body;
  requests()[0].expires_at = new Date(Date.now() - HOUR).toISOString();
  for (const code of [token, "b".repeat(43), "curto"]) {
    assert.equal(
      (await send(tracking, { token: code, action: "read" })).status,
      404
    );
  }
});

test("sem o segredo, as tarefas dos pedidos não correm", async () => {
  launch();
  await ask();
  emails.length = 0;
  for (const cron of [purge, due]) {
    assert.equal((await run(cron, "errado")).status, 401);
  }
  assert.equal(emails.length, 0);
});

test("ao fim de um dia sem resposta, envia outros contactos uma só vez", async () => {
  launch();
  await ask();
  emails.length = 0;
  age(30);
  failNextEmail();
  assert.equal((await run(due)).status, 500);
  assert.equal((await run(due)).body.sent, 1);
  assert.equal((await run(due)).body.sent, 0);
  assert.equal(emails.length, 1);
  assert.ok(emails[0].html.includes("Brilha"));

  db.failNext("GET", "service_requests");
  assert.equal((await run(due)).status, 500);
});

test("a limpeza apaga os registos dos emails dos pedidos antigos", async () => {
  db.functions.purge_service_requests = () => 3;
  const old = new Date(Date.now() - 61 * 24 * HOUR).toISOString();
  const add = (email_type: string, created_at: string) =>
    db.add("transactional_email_deliveries", {
      id: crypto.randomUUID(), business_id: OWNED, email_type, created_at
    });
  add("service_request_new:1", old);
  add("service_request_new:2", new Date().toISOString());
  add("business_published", old);

  for (const [method, table] of [
    ["POST", "rpc/purge_service_requests"],
    ["DELETE", "transactional_email_deliveries"]
  ] as const) {
    db.failNext(method, table);
    assert.equal((await run(purge)).status, 500);
  }
  assert.deepEqual((await run(purge)).body, { success: true, deleted: 3 });
  assert.deepEqual(
    db.rows("transactional_email_deliveries").map((row) => row.email_type),
    ["service_request_new:2", "business_published"]
  );
});
