import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import {
  addSubscription,
  addUser,
  db,
  emails,
  failNextStripe,
  FEATURED_PRICE,
  jsonRequest,
  loadModule,
  PREMIUM_PRICE,
  reset,
  signIn,
  silenceLogs,
  stripeCalls,
  stripeEvent
} from "./helpers/server";

type Route = { POST: (request: Request) => Promise<Response> };

const cancel = loadModule<Route>("app/api/stripe/cancel-subscription/route.ts");
const reactivate = loadModule<Route>(
  "app/api/stripe/reactivate-subscription/route.ts"
);
const downgrade = loadModule<Route>(
  "app/api/stripe/downgrade-featured/route.ts"
);
const upgrade = loadModule<Route>("app/api/stripe/upgrade-premium/route.ts");
const changeCard = loadModule<Route>(
  "app/api/stripe/update-payment-method/route.ts"
);
const webhook = loadModule<Route>("app/api/stripe/webhook/route.ts");

const OWNER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";

type Business = {
  plan: string;
  subscription_status: string;
  cancel_at_period_end: boolean;
  current_period_end: string | null;
};

silenceLogs();

beforeEach(() => {
  reset();
  addUser(OWNER, "dono@exemplo.pt");
  addUser(OTHER, "outra@exemplo.pt");
  signIn(OWNER);
});

function addPaid(
  plan: "featured" | "premium",
  { status = "active", cancelled = false } = {}
) {
  db.add("businesses", {
    id: "loja",
    user_id: OWNER,
    name: "Loja",
    slug: "loja",
    plan,
    stripe_subscription_id: "sub_1",
    subscription_status: status,
    cancel_at_period_end: cancelled,
    current_period_end: null
  });
  return addSubscription(
    "sub_1",
    plan === "premium" ? PREMIUM_PRICE : FEATURED_PRICE,
    { status, cancel_at_period_end: cancelled, customer: "cus_1" }
  );
}

const getBusiness = () => db.rows<Business>("businesses")[0];
const call = (route: Route, businessId: string | null = "loja") =>
  route.POST(jsonRequest({ businessId }));

const ROUTES: [string, Route][] = [
  ["cancelar a renovação", cancel],
  ["retomar a renovação", reactivate],
  ["descer para o Destaque", downgrade],
  ["subir para o Premium", upgrade],
  ["trocar o pagamento", changeCard]
];

for (const [name, route] of ROUTES) {
  test(`${name}: só o dono, com sessão e num negócio válido`, async () => {
    addPaid("premium");

    assert.equal((await call(route, null)).status, 400);
    signIn(null);
    assert.equal((await call(route)).status, 401);
    signIn(OTHER);
    assert.equal((await call(route)).status, 404);

    assert.deepEqual(stripeCalls, []);
    assert.equal(getBusiness().plan, "premium");
  });
}

test("cancelar guarda o plano até ao fim e repetir não faz nada", async () => {
  addPaid("premium");

  const response = await call(cancel);
  assert.equal(response.status, 200);
  assert.equal(
    (await response.json()).currentPeriodEnd,
    "2027-02-01T00:00:00.000Z"
  );
  assert.equal(getBusiness().plan, "premium");
  assert.equal(getBusiness().cancel_at_period_end, true);
  assert.equal(getBusiness().current_period_end, "2027-02-01T00:00:00.000Z");

  assert.equal((await call(cancel)).status, 200);
  assert.equal(stripeCalls.length, 1);
});

test("retomar volta a renovar e repetir não faz nada", async () => {
  addPaid("featured", { cancelled: true });

  assert.equal((await call(reactivate)).status, 200);
  assert.equal(getBusiness().cancel_at_period_end, false);
  assert.equal((await call(reactivate)).status, 200);
  assert.deepEqual(
    stripeCalls.map(({ params }) => params),
    [{ cancel_at_period_end: false }]
  );
});

test("um plano oferecido, sem Stripe, não tem renovação para mudar", async () => {
  db.add("businesses", {
    id: "loja",
    user_id: OWNER,
    plan: "featured",
    stripe_subscription_id: null,
    subscription_status: "free_month",
    cancel_at_period_end: false
  });

  assert.equal((await call(cancel)).status, 400);
  assert.equal((await call(reactivate)).status, 400);
  assert.equal((await call(downgrade)).status, 409);
  assert.equal((await call(changeCard)).status, 409);
});

test("se o Stripe falhar, o plano fica como estava", async () => {
  for (const [name, route, options] of [
    ["cancelar", cancel, {}],
    ["retomar", reactivate, { cancelled: true }],
    ["descer", downgrade, {}],
    ["trocar", changeCard, {}]
  ] as const) {
    db.reset();
    addPaid("premium", options);
    const before = structuredClone(getBusiness());
    failNextStripe();

    assert.equal((await call(route)).status, 500, name);
    assert.deepEqual(getBusiness(), before, name);
  }
  assert.equal(emails.length, 0);
});

test("se a nossa base de dados falhar ao cancelar, tentar outra vez resolve", async () => {
  addPaid("premium");
  db.failNext("PATCH", "businesses");

  assert.equal((await call(cancel)).status, 500);
  assert.equal((await call(cancel)).status, 200);
  assert.equal(getBusiness().cancel_at_period_end, true);
});

test("descer para o Destaque muda o preço na mesma subscrição e confirma por email", async () => {
  addPaid("premium");

  assert.equal((await call(downgrade)).status, 200);
  assert.equal(getBusiness().plan, "featured");
  const [{ id, params }] = stripeCalls;
  assert.equal(id, "sub_1");
  assert.deepEqual((params as { items: unknown }).items, [
    { id: "item_sub_1", price: FEATURED_PRICE }
  ]);
  assert.equal(
    (params as { proration_behavior: string }).proration_behavior,
    "create_prorations"
  );
  assert.equal(emails.length, 1);

  assert.equal((await call(downgrade)).status, 409);
  assert.equal(emails.length, 1);
});

test("com pagamentos em falta ou a renovação cancelada, não se desce de plano", async () => {
  for (const options of [{ status: "past_due" }, { cancelled: true }]) {
    db.reset();
    addPaid("premium", options);
    assert.equal((await call(downgrade)).status, 409);
  }
  assert.deepEqual(stripeCalls, []);
});

test("trocar o cartão abre uma página sem cobrança, para o mesmo cliente", async () => {
  addPaid("featured");

  const response = await call(changeCard);
  assert.equal(response.status, 200);
  assert.match((await response.json()).url, /^https:/);
  const params = stripeCalls[0].params as Record<string, unknown>;
  assert.equal(params.mode, "setup");
  assert.equal(params.customer, "cus_1");
  assert.equal(params.line_items, undefined);

  db.reset();
  addPaid("featured", { cancelled: true });
  assert.equal((await call(changeCard)).status, 409);
});

/** O aviso do Stripe depois de o dono guardar o cartão novo. */
const cardSaved = (subscriptionId = "sub_1") =>
  webhook.POST(
    stripeEvent("checkout.session.completed", {
      mode: "setup",
      setup_intent: "novo",
      metadata: {
        flow: "update_payment_method",
        businessId: "loja",
        subscriptionId
      }
    })
  );

test("o cartão novo passa a pagar a subscrição e a mensalidade em falta", async () => {
  const subscription = addPaid("featured", { status: "past_due" });
  subscription.latest_invoice = { id: "in_1", status: "open" };

  assert.equal((await cardSaved()).status, 200);
  assert.equal(subscription.default_payment_method, "pm_novo");
  assert.deepEqual(
    stripeCalls.map(({ action, id }) => [action, id]),
    [
      ["update", "sub_1"],
      ["pay", "in_1"]
    ]
  );
});

test("com os pagamentos em dia, o cartão novo não é cobrado", async () => {
  const subscription = addPaid("featured");
  subscription.latest_invoice = { id: "in_1", status: "paid" };

  await cardSaved();
  assert.deepEqual(
    stripeCalls.map(({ action }) => action),
    ["update"]
  );
});

test("um cartão para uma subscrição já substituída é ignorado", async () => {
  addPaid("featured");
  addSubscription("sub_antiga", FEATURED_PRICE);

  assert.equal((await cardSaved("sub_antiga")).status, 200);
  assert.deepEqual(stripeCalls, []);
});
