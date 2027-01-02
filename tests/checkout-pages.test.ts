import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import {
  addSubscription,
  addUser,
  ADMIN_ID,
  completeCheckout,
  db,
  emails,
  failNextStripe,
  FEATURED_PRICE,
  getRequest,
  jsonRequest,
  loadModule,
  PREMIUM_PRICE,
  reset,
  signIn,
  silenceLogs,
  stripeCalls
} from "./helpers/server";

type Post = { POST: (request: Request) => Promise<Response> };
type Get = { GET: (request: Request) => Promise<Response> };

const create = loadModule<Post>(
  "app/api/stripe/create-checkout-session/route.ts"
);
const activate = loadModule<Post>("app/api/stripe/activate-premium/route.ts");
const recover = loadModule<Post>("app/api/stripe/recover-checkout/route.ts");
const publish = loadModule<Post>("app/api/publish-business/route.ts");
const checkoutStatus = loadModule<Get>(
  "app/api/stripe/checkout-status/route.ts"
);
const premiumStatus = loadModule<Get>("app/api/stripe/premium-status/route.ts");

const OWNER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";

type Checkout = { session_id: string; business_id: string | null };

silenceLogs();

beforeEach(() => {
  reset();
  addUser(OWNER, "dono@exemplo.pt");
  addUser(OTHER, "outra@exemplo.pt");
  signIn(OWNER);
});

function addDraft(form: Record<string, unknown> = {}) {
  db.add("business_drafts", {
    id: "rascunho",
    user_id: OWNER,
    data: {
      logoUrl: null,
      imageUrls: [],
      form: {
        name: "Padaria Nova",
        category_id: "padarias",
        specialtyIds: [],
        description: "Pão fresco todos os dias.",
        phone: "210000000",
        hasPhysicalAddress: false,
        street: "",
        number: "",
        postalCode: "",
        city: "Montijo",
        servesAtCustomerLocation: false,
        serviceAreas: [],
        faqs: [],
        services: [],
        is24Hours: true,
        openingHours: [],
        ...form
      }
    }
  });
}

function addBusiness(changes: Record<string, unknown> = {}) {
  db.add("businesses", {
    id: "loja",
    user_id: OWNER,
    name: "Loja",
    slug: "loja",
    plan: "free",
    is_visible: true,
    stripe_subscription_id: null,
    subscription_status: null,
    cancel_at_period_end: false,
    ...changes
  });
}

const start = (body: unknown = { draftId: "rascunho", plan: "premium" }) =>
  create.POST(jsonRequest(body));
const begin = (body: unknown = { businessId: "loja", plan: "featured" }) =>
  activate.POST(jsonRequest(body));
const finish = (sessionId = "cs_1") => recover.POST(jsonRequest({ sessionId }));
const getStatus = async (route: Get, query: string) => {
  const response = await route.GET(getRequest(`/api?${query}`));
  return { code: response.status, ...(await response.json()) };
};

test("pagar um negócio novo cobra o plano escolhido e fica ligado ao rascunho", async () => {
  addDraft();

  const response = await start();
  assert.equal(response.status, 200);
  const params = stripeCalls[0].params as {
    line_items: unknown;
    customer_email: string;
    metadata: unknown;
  };
  assert.deepEqual(params.line_items, [{ price: PREMIUM_PRICE, quantity: 1 }]);
  assert.equal(params.customer_email, "dono@exemplo.pt");
  assert.deepEqual(params.metadata, { draftId: "rascunho", plan: "premium" });
  assert.equal(db.rows<Checkout>("stripe_checkouts")[0].session_id, "cs_1");
});

test("só se paga um rascunho próprio e um plano que existe", async () => {
  addDraft();

  assert.equal((await start({ plan: "premium" })).status, 400);
  assert.equal(
    (await start({ draftId: "rascunho", plan: "ouro" })).status,
    400
  );
  signIn(null);
  assert.equal((await start()).status, 401);
  signIn(OTHER);
  assert.equal((await start()).status, 404);
  assert.deepEqual(stripeCalls, []);
});

test("um robô não chega ao pagamento", async () => {
  addDraft({ contactFax: "sou um robô" });

  assert.equal((await start()).status, 400);
  assert.deepEqual(stripeCalls, []);
});

test("se o pagamento não ficar registado, a página do Stripe é fechada", async () => {
  addDraft();
  db.failNext("POST", "stripe_checkouts");

  assert.equal((await start()).status, 500);
  assert.deepEqual(
    stripeCalls.map(({ action }) => action),
    ["checkout", "expire"]
  );
});

test("ninguém paga um negócio que já está publicado", async () => {
  addDraft();
  addSubscription("sub_1", PREMIUM_PRICE);
  await start();
  completeCheckout("cs_1", "sub_1");
  assert.equal((await finish()).status, 200);

  // Volta atrás no browser e escolhe outra vez o plano.
  const again = await start();
  assert.equal(again.status, 409);
  assert.match((await again.json()).error, /área de cliente/);
  assert.equal(
    stripeCalls.filter(({ action }) => action === "checkout").length,
    1
  );
});

test("o nome repetido conta mesmo com maiúsculas diferentes, mas só na categoria", async () => {
  addDraft({ name: " padaria 100%_nova " });
  addBusiness({ name: "Padaria 100%_Nova", category_id: "cafés" });
  addBusiness({
    id: "outra",
    slug: "outra",
    name: "Padaria 100 por cento nova",
    category_id: "padarias"
  });
  assert.equal((await start()).status, 200);

  addBusiness({
    id: "igual",
    slug: "igual",
    name: "Padaria 100%_Nova",
    category_id: "padarias"
  });
  assert.equal((await start()).status, 409);
});

test("publicar grátis duas vezes o mesmo rascunho cria um só negócio", async () => {
  addDraft();
  const send = () => publish.POST(jsonRequest({ draftId: "rascunho" }));

  const both = await Promise.all([send(), send()]);
  assert.equal(both.filter(({ status }) => status === 200).length, 1);
  assert.equal((await send()).status, 409);
  assert.equal(db.rows("businesses").length, 1);
  // Um email para o dono e um aviso para a Montra.
  assert.equal(emails.length, 2);
});

test("recuperar um pagamento publica o negócio uma só vez", async () => {
  addDraft();
  addSubscription("sub_1", PREMIUM_PRICE);
  await start();

  const pending = await finish();
  assert.equal(pending.status, 409);
  assert.equal((await pending.json()).status, "pending");
  assert.equal(db.rows("businesses").length, 0);

  completeCheckout("cs_1", "sub_1");
  assert.equal((await (await finish()).json()).alreadyProcessed, false);
  assert.equal((await (await finish()).json()).alreadyProcessed, true);
  assert.equal(db.rows("businesses").length, 1);
});

test("só quem pagou recupera o pagamento", async () => {
  addDraft();
  await start();

  assert.equal((await finish("")).status, 400);
  assert.equal((await finish("cs_outra")).status, 404);
  signIn(OTHER);
  assert.equal((await finish()).status, 403);
  signIn(null);
  assert.equal((await finish()).status, 401);
});

test("recuperar com o Stripe em baixo não perde o pagamento", async () => {
  addDraft();
  addSubscription("sub_1", PREMIUM_PRICE);
  await start();
  completeCheckout("cs_1", "sub_1");
  failNextStripe();

  assert.equal((await finish()).status, 500);
  assert.equal((await finish()).status, 200);
});

test("a página de publicação acompanha o pagamento até ao fim", async () => {
  addDraft();
  addSubscription("sub_1", PREMIUM_PRICE);
  await start();
  const status = () => getStatus(checkoutStatus, "session_id=cs_1");

  assert.equal((await status()).status, "processing");
  completeCheckout("cs_1", "sub_1");
  await finish();
  const done = await status();
  assert.equal(done.status, "completed");
  assert.equal(done.plan, "premium");
  assert.ok(done.businessSlug);

  db.rows<Checkout>("stripe_checkouts")[0].business_id = null;
  assert.equal((await status()).status, "failed");

  assert.equal((await getStatus(checkoutStatus, "")).code, 400);
  assert.equal(
    (await getStatus(checkoutStatus, "session_id=cs_outra")).code,
    404
  );
  db.failNext("GET", "stripe_checkouts");
  assert.equal((await status()).code, 500);
});

test("aderir a um plano cobra o preço certo e liga-se ao negócio", async () => {
  addBusiness();

  assert.equal((await begin()).status, 200);
  const params = stripeCalls[0].params as {
    line_items: unknown;
    metadata: Record<string, string>;
  };
  assert.deepEqual(params.line_items, [{ price: FEATURED_PRICE, quantity: 1 }]);
  assert.deepEqual(params.metadata, {
    flow: "activate_existing_business",
    businessId: "loja",
    userId: OWNER,
    plan: "featured"
  });
  assert.equal(db.rows<{ plan: string }>("businesses")[0].plan, "free");
});

test("só o dono adere, e a um plano que existe", async () => {
  addBusiness();

  assert.equal((await begin({ plan: "premium" })).status, 400);
  assert.equal((await begin({ businessId: "loja", plan: "ouro" })).status, 400);
  signIn(null);
  assert.equal((await begin()).status, 401);
  signIn(OTHER);
  assert.equal((await begin()).status, 404);
  assert.deepEqual(stripeCalls, []);
});

test("quem já tem uma subscrição não paga duas", async () => {
  for (const status of ["active", "past_due", "trialing"]) {
    db.reset();
    addBusiness({
      plan: "featured",
      stripe_subscription_id: "sub_1",
      subscription_status: status
    });
    assert.equal((await begin()).status, 409, status);
  }
  assert.deepEqual(stripeCalls, []);
});

test("quem cancelou ou está no mês grátis pode aderir", async () => {
  for (const changes of [
    { stripe_subscription_id: "sub_1", subscription_status: "canceled" },
    { plan: "featured", subscription_status: "free_month" }
  ]) {
    db.reset();
    addBusiness(changes);
    assert.equal((await begin()).status, 200);
  }
});

test("só a administração paga um plano para um negócio escondido", async () => {
  addBusiness({ is_visible: false });
  assert.equal((await begin()).status, 403);

  db.reset();
  addBusiness({ is_visible: false, user_id: ADMIN_ID });
  signIn(ADMIN_ID);
  assert.equal((await begin()).status, 200);
});

test("se o Stripe falhar ao aderir, o negócio continua gratuito", async () => {
  addBusiness();
  failNextStripe();

  assert.equal((await begin()).status, 500);
  assert.equal(db.rows<{ plan: string }>("businesses")[0].plan, "free");
});

test("ao voltar do pagamento, o plano fica ativo mesmo sem o aviso do Stripe", async () => {
  addBusiness();
  addSubscription("sub_1", FEATURED_PRICE);
  await begin();
  const status = (query = "business_id=loja&session_id=cs_1") =>
    getStatus(premiumStatus, query);

  assert.equal((await status()).status, "processing");
  completeCheckout("cs_1", "sub_1");
  assert.equal((await status("business_id=loja")).status, "processing");
  assert.equal((await status()).plan, "featured");
  assert.equal((await status()).status, "completed");
  assert.equal(emails.length, 1);
});

test("o pagamento de um negócio não ativa outro", async () => {
  addBusiness();
  addBusiness({ id: "outra", slug: "outra" });
  addSubscription("sub_1", FEATURED_PRICE);
  await begin();
  completeCheckout("cs_1", "sub_1");

  const wrong = await getStatus(
    premiumStatus,
    "business_id=outra&session_id=cs_1"
  );
  assert.equal(wrong.code, 403);
  assert.ok(
    db.rows<{ plan: string }>("businesses").every(({ plan }) => plan === "free")
  );

  assert.equal((await getStatus(premiumStatus, "")).code, 400);
  signIn(OTHER);
  assert.equal((await getStatus(premiumStatus, "business_id=loja")).code, 404);
  signIn(null);
  assert.equal((await getStatus(premiumStatus, "business_id=loja")).code, 401);
});
