import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { beforeEach } from "node:test";

import {
  addUser,
  ADMIN_ID,
  db,
  files,
  jsonRequest,
  loadModule,
  reset,
  signIn,
  signInToApp,
  silenceLogs
} from "./helpers/server";

type Handler = (request: Request) => Promise<Response>;

const claims = loadModule<{ POST: Handler }>(
  "app/api/business-claims/route.ts"
);
const cancelClaim = loadModule<{
  PATCH: (
    request: Request,
    context: { params: Promise<{ claimId: string }> }
  ) => Promise<Response>;
}>("app/api/business-claims/[claimId]/cancel/route.ts");
const deleteBusiness = loadModule<{ DELETE: Handler }>(
  "app/api/delete-business/route.ts"
);
const deleteAccount = loadModule<{ DELETE: Handler }>(
  "app/api/account/delete/route.ts"
);
const publish = loadModule<{ POST: Handler }>(
  "app/api/publish-business/route.ts"
);
const events = loadModule<{ POST: Handler }>(
  "app/api/business-events/route.ts"
);

const OWNER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const SHOP = "00000000-0000-4000-8000-0000000000b1";

silenceLogs();

beforeEach(() => {
  reset();
  addUser(OWNER, "dono@exemplo.pt");
  addUser(OTHER, "outra@exemplo.pt");
});

function addBusiness(id: string, userId: string) {
  db.add("businesses", {
    id,
    user_id: userId,
    name: "Loja de Teste",
    slug: id,
    plan: "free",
    logo_url: null,
    stripe_subscription_id: null,
    subscription_status: null,
    cancel_at_period_end: false
  });
}

const claimBody = {
  businessId: SHOP,
  fullName: "Ana Teste",
  roleInBusiness: "owner"
};

test("a app reivindica uma ficha e desiste do pedido com a sua sessão", async () => {
  addBusiness(SHOP, ADMIN_ID);
  const token = signInToApp(OWNER);

  const response = await claims.POST(jsonRequest(claimBody, "POST", token));
  assert.equal(response.status, 200);
  const { claimId } = (await response.json()) as { claimId: string };
  const [claim] = db.rows<{ claimant_user_id: string; status: string }>(
    "business_claims"
  );
  assert.equal(claim.claimant_user_id, OWNER);

  const cancelled = await cancelClaim.PATCH(jsonRequest({}, "PATCH", token), {
    params: Promise.resolve({ claimId })
  });
  assert.equal(cancelled.status, 200);
  assert.equal(
    db.rows<{ status: string }>("business_claims")[0].status,
    "cancelled"
  );
});

test("a app só apaga negócios de quem tem a sessão", async () => {
  addBusiness("meu", OWNER);
  addBusiness("alheio", OTHER);
  const token = signInToApp(OWNER);
  const remove = (businessId: string) =>
    deleteBusiness.DELETE(jsonRequest({ businessId }, "DELETE", token));

  assert.equal((await remove("alheio")).status, 404);
  assert.equal((await remove("meu")).status, 200);
  assert.deepEqual(
    db.rows<{ id: string }>("businesses").map(({ id }) => id),
    ["alheio"]
  );
});

test("apagar um negócio leva os ficheiros dele, mesmo os logótipos antigos", async () => {
  addBusiness("meu", OWNER);
  const mine = [
    "logo/antigo.webp",
    "logo/novo.webp",
    "images/1.webp",
    "campaigns/1.webp"
  ];
  mine.forEach((name) => files.add(`businesses/meu/${name}`));
  files.add("businesses/alheio/logo/a.webp");
  const token = signInToApp(OWNER);

  await deleteBusiness.DELETE(
    jsonRequest({ businessId: "meu" }, "DELETE", token)
  );
  assert.deepEqual([...files], ["businesses/alheio/logo/a.webp"]);

  addBusiness("outro", OWNER);
  files.add("businesses/outro/logo/antigo.webp");
  await deleteAccount.DELETE(
    jsonRequest({ confirmation: "ELIMINAR" }, "DELETE", token)
  );
  assert.deepEqual([...files], ["businesses/alheio/logo/a.webp"]);
});

test("se apagar o negócio falhar, a página fica completa", async () => {
  addBusiness("meu", OWNER);
  db.add("business_hours", { business_id: "meu", day: "Segunda" });
  db.add("business_images", {
    business_id: "meu",
    url: "businesses/meu/images/1.webp"
  });
  files.add("businesses/meu/images/1.webp");
  db.failNext("DELETE", "businesses");

  const response = await deleteBusiness.DELETE(
    jsonRequest({ businessId: "meu" }, "DELETE", signInToApp(OWNER))
  );
  assert.equal(response.status, 500);
  assert.equal(db.rows("business_hours").length, 1);
  assert.equal(db.rows("business_images").length, 1);
  assert.equal(files.size, 1);
});

test("apagar a conta na app pede a confirmação e poupa as outras contas", async () => {
  addBusiness("meu", OWNER);
  addBusiness("alheio", OTHER);
  const token = signInToApp(OWNER);
  const remove = (confirmation: string) =>
    deleteAccount.DELETE(jsonRequest({ confirmation }, "DELETE", token));

  assert.equal((await remove("sim")).status, 400);
  assert.equal((await remove("ELIMINAR")).status, 200);
  assert.deepEqual(
    db.rows<{ id: string }>("businesses").map(({ id }) => id),
    ["alheio"]
  );
});

test("publicar pela app respeita o dono do rascunho e o limite gratuito", async () => {
  addBusiness("um", OWNER);
  addBusiness("dois", OWNER);
  db.add(
    "business_drafts",
    { id: "meu", user_id: OWNER, data: { form: {}, imageUrls: [] } },
    { id: "alheio", user_id: OTHER, data: { form: {}, imageUrls: [] } }
  );
  const token = signInToApp(OWNER);
  const send = (draftId: string) =>
    publish.POST(jsonRequest({ draftId }, "POST", token));

  assert.equal((await send("alheio")).status, 404);
  assert.equal((await send("meu")).status, 403);
});

test("as visitas pela app contam, menos as do próprio dono", async () => {
  addBusiness(SHOP, OWNER);
  const visit = (token?: string) =>
    events.POST(
      jsonRequest({ businessId: SHOP, eventType: "page_view" }, "POST", token)
    );

  await visit(signInToApp(OWNER));
  assert.equal(db.rows("business_events").length, 0);
  await visit(signInToApp(OTHER));
  await visit();
  assert.equal(db.rows("business_events").length, 2);
});

test("uma sessão inválida é recusada, mesmo com os cookies de outra", async () => {
  addBusiness("meu", OWNER);
  signIn(OWNER);

  const response = await deleteBusiness.DELETE(
    jsonRequest({ businessId: "meu" }, "DELETE", "inventado")
  );

  assert.equal(response.status, 401);
  assert.equal(db.rows("businesses").length, 1);
});

test("o site continua a usar os cookies", async () => {
  addBusiness("meu", OWNER);
  const remove = () =>
    deleteBusiness.DELETE(jsonRequest({ businessId: "meu" }, "DELETE"));

  assert.equal((await remove()).status, 401);
  signIn(OWNER);
  assert.equal((await remove()).status, 200);
});

test("os pagamentos não aceitam a sessão da app", () => {
  for (const route of ["create-checkout-session", "upgrade-premium"]) {
    const source = readFileSync(`app/api/stripe/${route}/route.ts`, "utf8");
    assert.doesNotMatch(source, /createRequestClient/);
  }
});
