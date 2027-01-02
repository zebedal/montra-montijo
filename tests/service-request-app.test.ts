import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import {
  addUser,
  ADMIN_ID,
  db,
  jsonRequest,
  loadModule,
  reset,
  signInToApp,
  silenceLogs
} from "./helpers/server";

type Route = { POST: (request: Request) => Promise<Response> };

const services = loadModule<Route>(
  "app/api/service-requests/services/route.ts"
);
const received = loadModule<Route>(
  "app/api/service-requests/received/route.ts"
);
const business = loadModule<Route>(
  "app/api/service-requests/business/route.ts"
);
const tracking = loadModule<Route>(
  "app/api/service-requests/tracking/route.ts"
);

const OWNER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const SHOP = "00000000-0000-4000-8000-0000000000b1";
const REQUEST = "00000000-0000-4000-8000-0000000000c1";
const RECIPIENT = "00000000-0000-4000-8000-0000000000d1";

silenceLogs();

function appRequest(body: object, token?: string) {
  const request = jsonRequest(body, "POST", token);
  request.headers.set("x-montra-app", "1");
  return request;
}

beforeEach(() => {
  reset();
  process.env.VERCEL_ENV = "preview";
  addUser(OWNER, "dono@exemplo.pt");
  addUser(OTHER, "outra@exemplo.pt");
  db.add("categories", { id: "c1", slug: "limpezas" });
  db.add("businesses", {
    id: SHOP,
    user_id: OWNER,
    name: "Limpezas de Teste",
    slug: "limpezas-de-teste",
    phone: "912345678",
    city: "Montijo",
    category_id: "c1",
    is_visible: true
  });
  db.add("service_requests", {
    id: REQUEST,
    is_test: true,
    service: "limpezas",
    description: "",
    details: "Casa",
    locality: "Montijo",
    timing: "this_week",
    contact_mode: "call",
    call_time: "any",
    requester_name: "Ana",
    requester_phone: "961234567",
    requester_email: "ana@exemplo.pt",
    closed_at: null,
    created_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 86_400_000).toISOString()
  });
  db.add("service_request_recipients", {
    id: RECIPIENT,
    request_id: REQUEST,
    business_id: SHOP,
    seen_at: null,
    response: null,
    message: "",
    chosen_at: null
  });
});

test("com os pedidos fechados, a app recebe sempre 404", async () => {
  process.env.VERCEL_ENV = "production";
  delete process.env.SERVICE_REQUESTS_ENABLED;
  for (const route of [services, received, business, tracking]) {
    const response = await route.POST(appRequest({}, signInToApp(OWNER)));
    assert.equal(response.status, 404);
  }
});

test("sem o cabeçalho da app nem a origem do site, o pedido é recusado", async () => {
  for (const route of [services, received, business, tracking]) {
    assert.equal((await route.POST(jsonRequest({}))).status, 403);
  }
});

test("a app sabe que negócios recebem pedidos, sem dados da conta", async () => {
  db.add("businesses", {
    ...db.rows("businesses")[0],
    id: "00000000-0000-4000-8000-0000000000b2",
    slug: "sem-dono",
    user_id: ADMIN_ID
  });
  const response = await services.POST(appRequest({}));
  assert.equal(response.status, 200);
  const text = await response.text();
  assert.doesNotMatch(text, new RegExp(`user_id|${OWNER}|${ADMIN_ID}`));
  const found = JSON.parse(text).services.limpezas as {
    slug: string;
    canReceive: boolean;
  }[];
  assert.deepEqual(
    found.map(({ slug, canReceive }) => [slug, canReceive]),
    [
      ["limpezas-de-teste", true],
      ["sem-dono", false]
    ]
  );
});

test("só o dono vê os pedidos recebidos, e a lista não traz contactos", async () => {
  assert.equal((await received.POST(appRequest({}))).status, 401);
  assert.equal((await received.POST(appRequest({}, "inventado"))).status, 401);

  const read = async (userId: string) => {
    const response = await received.POST(appRequest({}, signInToApp(userId)));
    return response.text();
  };
  assert.deepEqual(JSON.parse(await read(OTHER)), { requests: [] });
  const mine = await read(OWNER);
  assert.equal(JSON.parse(mine).requests[0].id, RECIPIENT);
  assert.doesNotMatch(mine, /961|ana@exemplo|"Ana"/);
});

test("só o dono abre o pedido na app e responde", async () => {
  const open = (body: object, token?: string) =>
    business.POST(appRequest({ recipientId: RECIPIENT, ...body }, token));
  const owner = signInToApp(OWNER);

  assert.equal((await open({ action: "read" })).status, 404);
  assert.equal(
    (await open({ action: "read" }, signInToApp(OTHER))).status,
    404
  );

  const before = await (await open({ action: "read" }, owner)).json();
  assert.equal(before.phone, null);
  const seen = await (await open({ action: "see_contact" }, owner)).json();
  assert.match(seen.phone, /961/);
  const answered = await (
    await open(
      { action: "respond", response: "will_contact", message: "" },
      owner
    )
  ).json();
  assert.equal(answered.response, "will_contact");
  assert.doesNotMatch(JSON.stringify(answered), /ana@exemplo/);
});
