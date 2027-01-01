import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import {
  addUser,
  db,
  emails,
  loadModule,
  reset,
  silenceLogs
} from "./helpers/server";

const reports = loadModule<{
  GET: (request: unknown) => Promise<Response>;
}>("app/api/cron/send-monthly-free-business-reports/route.ts");

const OWNER = "00000000-0000-4000-8000-000000000001";

silenceLogs();

beforeEach(() => {
  reset();
  addUser(OWNER, "dono@exemplo.pt");
});

function addBusiness(id: string, pageViews: number) {
  db.add("businesses", {
    id,
    user_id: OWNER,
    name: id,
    slug: id,
    is_visible: true,
    plan: "free",
    phone: "912 345 678",
    is_24_hours: false
  });
  const lastMonth = new Date();
  lastMonth.setUTCDate(0);
  for (let index = 0; index < pageViews; index += 1) {
    db.add("business_events", {
      id: `${id}-${index}`,
      business_id: id,
      event_type: "page_view",
      created_at: lastMonth.toISOString()
    });
  }
}

async function run() {
  const url = "https://exemplo.pt/api/cron/send-monthly-free-business-reports";
  const request = new Request(url, {
    headers: { authorization: "Bearer cron" }
  });
  const response = await reports.GET(
    Object.assign(request, { nextUrl: new URL(url) })
  );
  return (await response.json()).totals;
}

test("o relatório sai uma só vez e só às páginas com atividade", async () => {
  addBusiness("loja", 6);
  addBusiness("parada", 2);

  const first = await run();
  assert.equal(first.sent, 1);
  assert.equal(first.noActivity, 1);
  assert.equal((await run()).alreadySent, 1);

  assert.equal(emails.length, 1);
  assert.match(emails[0].subject, /^loja/);
  assert.match(emails[0].html, /ainda não tem horário/);
  assert.doesNotMatch(emails[0].html, /não tem fotografias/);
});

test("um relatório que falha ao reservar não é enviado", async () => {
  addBusiness("loja", 6);
  db.failNext("POST", "transactional_email_deliveries");

  assert.equal((await run()).failed, 1);
  assert.equal(emails.length, 0);
  assert.equal((await run()).sent, 1);
});
