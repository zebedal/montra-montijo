import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import {
  addCheckout,
  addSubscription,
  addUser,
  db,
  FEATURED_PRICE,
  hasUser,
  jsonRequest,
  loadModule,
  removedFiles,
  reset,
  setDataElsewhere,
  signIn,
  silenceLogs,
  stripeCalls
} from "./helpers/server";

const { DELETE } = loadModule<{ DELETE: (request: Request) => Promise<Response> }>(
  "app/api/account/delete/route.ts"
);

const OWNER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const ACCOUNT_ROWS = [
  ["favorites", "user_id"],
  ["business_claims", "claimant_user_id"],
  ["business_quote_requests", "owner_user_id"],
  ["business_draft_images", "user_id"],
  ["transactional_email_deliveries", "user_id"],
  ["profiles", "id"]
] as const;

silenceLogs();

beforeEach(() => {
  reset();
  addUser(OWNER, "dono@exemplo.pt");
  addUser(OTHER, "outra@exemplo.pt");
  signIn(OWNER);

  for (const [userId, businessId] of [
    [OWNER, "negocio"],
    [OTHER, "alheio"]
  ]) {
    db.add("businesses", {
      id: businessId,
      user_id: userId,
      slug: businessId,
      plan: "free",
      logo_url: `businesses/${businessId}/logo/a.webp`
    });
    db.add("business_drafts", { id: `rascunho-${businessId}`, user_id: userId });
    for (const [table, column] of ACCOUNT_ROWS) {
      db.add(table, { [column]: userId });
    }
  }
});

const deleteAccount = () =>
  DELETE(jsonRequest({ confirmation: "ELIMINAR" }, "DELETE"));

function assertNothingDeleted() {
  assert.ok(hasUser(OWNER));
  assert.equal(db.rows("businesses").length, 2);
  assert.equal(db.rows("profiles").length, 2);
  assert.deepEqual(removedFiles, []);
}

test("num site com base de dados própria, apaga os negócios e o login", async () => {
  const response = await deleteAccount();

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true, keepsLogin: false });
  assert.equal(hasUser(OWNER), false);
  assert.ok(hasUser(OTHER));
  assert.deepEqual(
    db.rows<{ id: string }>("businesses").map(({ id }) => id),
    ["alheio"]
  );
  assert.deepEqual(removedFiles, [
    { bucket: "business-media", paths: ["businesses/negocio/logo/a.webp"] }
  ]);
});

test("com dados noutro site, apaga tudo deste e mantém o login", async () => {
  setDataElsewhere(true);
  db.add("business_claims", {
    id: "transferido",
    claimant_user_id: OTHER,
    current_owner_user_id: OWNER
  });

  const response = await deleteAccount();

  assert.deepEqual(await response.json(), { success: true, keepsLogin: true });
  assert.ok(hasUser(OWNER));
  for (const [table, column] of [
    ...ACCOUNT_ROWS,
    ["businesses", "user_id"],
    ["business_drafts", "user_id"]
  ] as const) {
    assert.deepEqual(
      db.rows(table).map((row) => row[column]),
      db.rows(table).map(() => OTHER),
      table
    );
    assert.ok(db.rows(table).length > 0, table);
  }
  const claim = db
    .rows("business_claims")
    .find(({ id }) => id === "transferido");
  assert.equal(claim?.current_owner_user_id, null);
});

test("numa base partilhada, sem dados no outro site, o login também sai", async () => {
  setDataElsewhere(false);

  assert.equal((await deleteAccount()).status, 200);
  assert.equal(hasUser(OWNER), false);
});

test("sem saber se há dados noutro site, não apaga nada", async () => {
  setDataElsewhere("error");

  assert.equal((await deleteAccount()).status, 500);
  assertNothingDeleted();
});

test("nenhuma subscrição por terminar deixa apagar a conta", async () => {
  const business = db.rows("businesses")[0];
  business.stripe_subscription_id = "sub_1";

  for (const status of [
    "active",
    "trialing",
    "past_due",
    "unpaid",
    "incomplete",
    "paused",
    null
  ]) {
    business.subscription_status = status;
    assert.equal((await deleteAccount()).status, 409, String(status));
    assertNothingDeleted();
  }

  business.subscription_status = "canceled";
  assert.equal((await deleteAccount()).status, 200);
});

test("fecha os pagamentos a meio antes de apagar a conta", async () => {
  db.add(
    "stripe_checkouts",
    { session_id: "cs_aberto", draft_id: "rascunho-negocio", status: "processing" },
    { session_id: "cs_antigo", draft_id: "rascunho-negocio", status: "processing" }
  );
  addCheckout("cs_aberto", "open");

  assert.equal((await deleteAccount()).status, 200);
  assert.deepEqual(stripeCalls, [{ action: "expire", id: "cs_aberto" }]);
});

test("um pagamento já feito e por publicar trava a eliminação", async () => {
  db.add("stripe_checkouts", {
    session_id: "cs_pago",
    draft_id: "rascunho-negocio",
    status: "processing"
  });
  addSubscription("sub_pago", FEATURED_PRICE);
  addCheckout("cs_pago", "complete", "sub_pago");

  assert.equal((await deleteAccount()).status, 409);
  assertNothingDeleted();
});
