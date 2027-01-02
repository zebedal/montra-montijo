import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import {
  addSubscription,
  addUser,
  db,
  FEATURED_PRICE,
  files,
  hasUser,
  jsonRequest,
  loadModule,
  reset,
  signIn,
  silenceLogs,
  stripeCalls,
  stripeEvent
} from "./helpers/server";

type Handler = (request: Request) => Promise<Response>;

const business = loadModule<{ DELETE: Handler }>(
  "app/api/delete-business/route.ts"
);
const account = loadModule<{ DELETE: Handler }>(
  "app/api/account/delete/route.ts"
);
const webhook = loadModule<{ POST: Handler }>("app/api/stripe/webhook/route.ts");

const OWNER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";

silenceLogs();

beforeEach(() => {
  reset();
  addUser(OWNER, "dono@exemplo.pt");
  addUser(OTHER, "outra@exemplo.pt");
  signIn(OWNER);
});

function addBusiness(id: string, changes: Record<string, unknown> = {}) {
  db.add("businesses", {
    id,
    user_id: OWNER,
    name: id,
    slug: id,
    plan: "free",
    stripe_subscription_id: null,
    subscription_status: null,
    cancel_at_period_end: false,
    ...changes
  });
}

function addPaid(id: string, status: string, cancelled = false) {
  addBusiness(id, {
    plan: "featured",
    stripe_subscription_id: `sub_${id}`,
    subscription_status: status,
    cancel_at_period_end: cancelled
  });
  return addSubscription(`sub_${id}`, FEATURED_PRICE, {
    status,
    cancel_at_period_end: cancelled
  });
}

const deleteBusiness = (businessId = "loja") =>
  business.DELETE(jsonRequest({ businessId }, "DELETE"));
const deleteAccount = (confirmation = "ELIMINAR") =>
  account.DELETE(jsonRequest({ confirmation }, "DELETE"));
const ids = (table: string) =>
  db.rows<{ id: string }>(table).map(({ id }) => id);

const ROUTES = [
  ["o negócio", deleteBusiness],
  ["a conta", deleteAccount]
] as const;

for (const [name, remove] of ROUTES) {
  test(`com a renovação ativa, não se apaga ${name}`, async () => {
    for (const status of ["active", "trialing", "past_due"]) {
      reset();
      addUser(OWNER, "dono@exemplo.pt");
      signIn(OWNER);
      addPaid("loja", status);

      const response = await remove();
      assert.equal(response.status, 409, status);
      assert.match((await response.json()).error, /renovação/);
      assert.deepEqual(ids("businesses"), ["loja"]);
      assert.equal(hasUser(OWNER), true);
      assert.deepEqual(stripeCalls, []);
    }
  });

  test(`quem já cancelou a renovação apaga ${name} e a subscrição acaba`, async () => {
    addPaid("loja", "active", true);

    assert.equal((await remove()).status, 200);
    assert.deepEqual(ids("businesses"), []);
    assert.deepEqual(
      stripeCalls.map(({ action, id }) => [action, id]),
      [["cancel", "sub_loja"]]
    );
  });

  test(`uma subscrição por pagar não fica esquecida no Stripe ao apagar ${name}`, async () => {
    for (const status of ["unpaid", "incomplete", "paused"]) {
      reset();
      addUser(OWNER, "dono@exemplo.pt");
      signIn(OWNER);
      addPaid("loja", status);

      assert.equal((await remove()).status, 200, status);
      assert.equal(stripeCalls.length, 1, status);
    }
  });

  test(`uma subscrição já terminada não volta a ser cancelada ao apagar ${name}`, async () => {
    addPaid("loja", "canceled");

    assert.equal((await remove()).status, 200);
    assert.deepEqual(stripeCalls, []);
  });

  test(`se o Stripe falhar, não se apaga ${name}`, async () => {
    // O Stripe de teste não conhece esta subscrição e responde com um erro.
    addBusiness("loja", {
      plan: "featured",
      stripe_subscription_id: "sub_desconhecida",
      subscription_status: "active",
      cancel_at_period_end: true
    });
    db.add("business_hours", { business_id: "loja", day: "Segunda" });

    assert.equal((await remove()).status, 500);
    assert.deepEqual(ids("businesses"), ["loja"]);
    assert.equal(db.rows("business_hours").length, 1);
    assert.equal(hasUser(OWNER), true);
  });

  test(`sem sessão, não se apaga ${name}`, async () => {
    addBusiness("loja");
    signIn(null);

    assert.equal((await remove()).status, 401);
    assert.deepEqual(ids("businesses"), ["loja"]);
  });
}

test("apagar um negócio guarda o registo do pagamento, já sem ligação", async () => {
  addBusiness("loja");
  addBusiness("outra");
  db.add(
    "stripe_checkouts",
    { session_id: "cs_1", business_id: "loja" },
    { session_id: "cs_2", business_id: "outra" }
  );

  assert.equal((await deleteBusiness()).status, 200);
  assert.deepEqual(ids("businesses"), ["outra"]);
  assert.deepEqual(
    db
      .rows<{ business_id: string | null }>("stripe_checkouts")
      .map(({ business_id }) => business_id),
    [null, "outra"]
  );
});

test("apagar a conta leva tudo o que é dela e mais nada", async () => {
  addBusiness("loja");
  addBusiness("alheia", { user_id: OTHER });
  for (const [user, shop] of [
    [OWNER, "loja"],
    [OTHER, "alheia"]
  ]) {
    db.add("profiles", { id: user });
    db.add("favorites", { user_id: user, business_id: "alheia" });
    db.add("business_hours", { business_id: shop });
    db.add("business_drafts", { id: `rascunho-${shop}`, user_id: user });
    db.add("business_draft_images", {
      user_id: user,
      path: `rascunhos/${shop}.webp`
    });
    db.add(
      "stripe_checkouts",
      { session_id: `cs_n_${shop}`, business_id: shop },
      { session_id: `cs_r_${shop}`, draft_id: `rascunho-${shop}` }
    );
    files.add(`rascunhos/${shop}.webp`);
    files.add(`businesses/${shop}/logo/a.webp`);
  }

  assert.equal((await deleteAccount()).status, 200);

  assert.equal(hasUser(OWNER), false);
  assert.equal(hasUser(OTHER), true);
  assert.deepEqual(ids("businesses"), ["alheia"]);
  assert.deepEqual(ids("profiles"), [OTHER]);
  assert.deepEqual(ids("business_drafts"), ["rascunho-alheia"]);
  assert.equal(db.rows("favorites").length, 1);
  assert.equal(db.rows("business_hours").length, 1);
  assert.equal(db.rows("stripe_checkouts").length, 2);
  assert.deepEqual(
    [...files],
    ["rascunhos/alheia.webp", "businesses/alheia/logo/a.webp"]
  );
});

test("uma renovação ativa num só negócio trava a conta inteira", async () => {
  addPaid("cancelada", "active", true);
  addPaid("ativa", "active");

  assert.equal((await deleteAccount()).status, 409);
  assert.deepEqual(ids("businesses"), ["cancelada", "ativa"]);
  assert.deepEqual(stripeCalls, []);
});

test("se a base de dados falhar, a conta e os ficheiros ficam e pode repetir-se", async () => {
  for (const [method, table] of [
    ["GET", "businesses"],
    ["GET", "business_drafts"],
    ["DELETE", "stripe_checkouts"],
    ["DELETE", "businesses"]
  ] as const) {
    db.reset();
    addBusiness("loja");
    files.add("businesses/loja/logo/a.webp");
    db.failNext(method, table);

    assert.equal((await deleteAccount()).status, 500, `${method} ${table}`);
    assert.deepEqual(ids("businesses"), ["loja"]);
    assert.equal(files.size, 1);
    assert.equal(hasUser(OWNER), true);
  }

  assert.equal((await deleteAccount()).status, 200);
  assert.equal(hasUser(OWNER), false);
});

test("o aviso do Stripe que chega depois de apagar não dá erro", async () => {
  const subscription = addPaid("loja", "active", true);
  await deleteAccount();

  const response = await webhook.POST(
    stripeEvent("customer.subscription.deleted", {
      ...subscription,
      status: "canceled"
    })
  );
  assert.equal(response.status, 200);
});
