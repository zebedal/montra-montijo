import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import {
  addUser,
  ADMIN_ID,
  db,
  emails,
  loadModule,
  reset,
  silenceLogs
} from "./helpers/server";

const reminders = loadModule<{
  GET: (request: Request) => Promise<Response>;
}>("app/api/cron/send-quote-request-reminders/route.ts");

const OWNER = "00000000-0000-4000-8000-000000000001";
const HOUR = 60 * 60 * 1000;

silenceLogs();

beforeEach(() => {
  reset();
  addUser(OWNER, "dono@exemplo.pt");
  db.add("businesses", { id: "loja", user_id: OWNER, name: "Loja <b>" });
});

function addRequest(
  id: string,
  hoursAgo: number,
  changes: Record<string, unknown> = {}
) {
  db.add("business_quote_requests", {
    id,
    business_id: "loja",
    owner_user_id: OWNER,
    requester_name: "Maria Silva",
    requester_phone: "912 345 678",
    requester_email: null,
    description: `Pedido ${id} <script>`,
    status: "new",
    created_at: new Date(Date.now() - hoursAgo * HOUR).toISOString(),
    ...changes
  });
}

function run(secret = "cron") {
  return reminders.GET(
    new Request("https://exemplo.pt/api/cron/send-quote-request-reminders", {
      headers: { authorization: `Bearer ${secret}` }
    }) as never
  );
}

test("lembra o negócio uma só vez, 48 horas depois", async () => {
  addRequest("a", 49);

  assert.equal((await run()).status, 200);
  await run();

  assert.equal(emails.length, 1);
  assert.equal(emails[0].to, "dono@exemplo.pt");
  assert.match(emails[0].html, /Maria Silva/);
  assert.match(emails[0].html, /href="tel:912345678"/);
  assert.match(emails[0].html, /Loja &lt;b&gt;/);
  assert.doesNotMatch(emails[0].html, /<script>/);
});

test("não lembra pedidos recentes, antigos, respondidos ou sem dono", async () => {
  addRequest("recente", 47);
  addRequest("antigo", 8 * 24);
  for (const status of ["contacted", "quoted", "completed", "archived"]) {
    addRequest(status, 50, { status });
  }
  db.add("businesses", { id: "montra", user_id: ADMIN_ID, name: "Montra" });
  addRequest("montra", 50, {
    business_id: "montra",
    owner_user_id: ADMIN_ID
  });
  addRequest("dono-anterior", 50, { owner_user_id: ADMIN_ID });

  await run();
  assert.equal(emails.length, 0);
});

test("junta os pedidos em atraso num só email", async () => {
  addRequest("a", 60);
  addRequest("b", 50);

  await run();
  await run();

  assert.equal(emails.length, 1);
  assert.match(emails[0].subject, /2 pedidos/);
});

test("um pedido novo não volta a lembrar os anteriores", async () => {
  addRequest("a", 72);
  await run();
  db.rows<{ status: string }>("business_quote_requests")[0].status =
    "contacted";
  addRequest("antes", 90);
  addRequest("b", 49);
  await run();

  assert.equal(emails.length, 2);
  assert.match(emails[1].html, /Pedido b/);
  assert.doesNotMatch(emails[1].html, /Pedido (a|antes) /);
});

test("sem o segredo, não sai nada", async () => {
  addRequest("a", 49);
  assert.equal((await run("errado")).status, 401);
  assert.equal(emails.length, 0);
});
