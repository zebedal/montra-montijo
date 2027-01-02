import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test, { beforeEach } from "node:test";

import {
  addSubscription,
  addUser,
  db,
  emails,
  FEATURED_PRICE,
  jsonRequest,
  loadModule,
  reset,
  signIn,
  signInToApp,
  silenceLogs,
  storePurchases,
  stripeCalls,
  stripeEvent
} from "./helpers/server";

import {
  getStoreBillingWarning,
  getStorePlanNotice,
  getStoreProductId,
  getStoreProductName,
  MAX_STORE_BUSINESSES
} from "../lib/store/store-subscription";

const STORE_PRODUCT_IDS = Array.from({ length: MAX_STORE_BUSINESSES }, (_, index) =>
  getStoreProductId("featured", index + 1)
);

type Route = Record<
  "POST" | "DELETE" | "GET",
  (request: Request) => Promise<Response>
>;

const webhook = loadModule<Route>("app/api/store/webhook/route.ts");
const check = loadModule<Route>("app/api/store/check/route.ts");
const stripeWebhook = loadModule<Route>("app/api/stripe/webhook/route.ts");
const activate = loadModule<Route>("app/api/stripe/activate-premium/route.ts");
const deleteBusiness = loadModule<Route>("app/api/delete-business/route.ts");
const deleteAccount = loadModule<Route>("app/api/account/delete/route.ts");
const cron = loadModule<Route>("app/api/cron/manage-free-months/route.ts");

const OWNER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const SHOP = "10000000-0000-4000-8000-000000000001";
const SECOND = "10000000-0000-4000-8000-000000000002";
const SECRET = "segredo-da-loja";
const DAY = 24 * 60 * 60 * 1000;
const inDays = (days: number) => new Date(Date.now() + days * DAY).toISOString();

type Business = {
  plan: string;
  stripe_subscription_id: string | null;
  subscription_status: string | null;
  cancel_at_period_end: boolean;
  current_period_end: string | null;
};

silenceLogs();

beforeEach(() => {
  reset();
  addUser(OWNER, "dono@exemplo.pt");
  addUser(OTHER, "outra@exemplo.pt");
  Object.assign(process.env, {
    REVENUECAT_API_KEY: "sk_loja",
    REVENUECAT_WEBHOOK_SECRET: SECRET,
    STORE_PURCHASES_ENABLED: "true"
  });
  delete process.env.STORE_SANDBOX_ENABLED;
});

function addBusiness(changes: Record<string, unknown> = {}) {
  db.add("businesses", {
    id: SHOP,
    user_id: OWNER,
    name: "Loja de Teste",
    slug: "loja-de-teste",
    plan: "free",
    is_visible: true,
    stripe_subscription_id: null,
    subscription_status: null,
    cancel_at_period_end: false,
    current_period_end: null,
    ...changes
  });
}

const getBusiness = (id = SHOP) => {
  const row = db
    .rows<Business & { id: string }>("businesses")
    .find((business) => business.id === id)!;
  return {
    plan: row.plan,
    stripe: row.stripe_subscription_id,
    status: row.subscription_status,
    cancels: row.cancel_at_period_end,
    end: row.current_period_end
  };
};
const storeRows = () => db.rows("store_subscriptions");

type StoreRow = {
  business_id: string | null;
  product_id: string;
  status: string;
  store: string | null;
  expires_at: string | null;
  updated_at: string;
};
const rowOf = (id: string) =>
  db.rows<StoreRow>("store_subscriptions").find((row) => row.business_id === id);

/** Antes de cada compra, `check` guarda um produto para o negócio. */
function reserve(id: string, productId = STORE_PRODUCT_IDS[0]) {
  db.add("store_subscriptions", {
    user_id: OWNER,
    product_id: productId,
    business_id: id,
    status: "reserved",
    store: null,
    expires_at: null,
    updated_at: inDays(0)
  });
}

/** O que a loja diz da compra do Destaque deste negócio. */
function setPurchase(changes: Record<string, unknown> = {}, id = SHOP) {
  const purchase = {
    store: "app_store",
    is_sandbox: false,
    expires_date: inDays(30),
    purchase_date: inDays(0),
    unsubscribe_detected_at: null,
    billing_issues_detected_at: null,
    grace_period_expires_date: null,
    refunded_at: null,
    ownership_type: "PURCHASED",
    store_transaction_id: "compra-1",
    ...changes
  };
  if (!rowOf(id)) reserve(id);
  storePurchases.set(OWNER, {
    ...storePurchases.get(OWNER),
    [rowOf(id)!.product_id]: purchase
  });
  return purchase;
}

const notify = (
  event: Record<string, unknown> = {},
  authorization: string | null = SECRET
) =>
  webhook.POST(
    new Request("https://exemplo.pt/api/store/webhook", {
      method: "POST",
      body: JSON.stringify({
        api_version: "1.0",
        event: { type: "INITIAL_PURCHASE", app_user_id: OWNER, ...event }
      }),
      headers: authorization ? { authorization } : {}
    })
  );

const ask = async (
  businessId: string,
  user: string | null = OWNER,
  buy = true,
  plan?: string
) => {
  const response = await check.POST(
    jsonRequest({ businessId, buy, plan }, "POST", user ? signInToApp(user) : undefined)
  );
  return { status: response.status, body: await response.json() };
};

test("uma compra na app ativa o Destaque até à data indicada pela loja", async () => {
  addBusiness();
  const { expires_date } = setPurchase();
  assert.equal((await notify()).status, 200);
  assert.deepEqual(getBusiness(), {
    plan: "featured",
    stripe: null,
    status: "active",
    cancels: false,
    end: expires_date
  });
  assert.equal(storeRows()[0].store, "app_store");
});

test("um aviso sem o segredo certo não muda nada", async () => {
  addBusiness();
  setPurchase();
  for (const value of [null, "", "errado", `${SECRET}x`]) {
    assert.equal((await notify({}, value)).status, 401);
  }
  assert.equal(getBusiness().plan, "free");
});

test("sem as chaves configuradas, a rota dos avisos fica fechada", async () => {
  addBusiness();
  setPurchase();
  delete process.env.REVENUECAT_WEBHOOK_SECRET;
  assert.equal((await notify({}, "undefined")).status, 503);
  assert.equal(getBusiness().plan, "free");
});

test("o que conta é o que a loja confirma, e não o que o aviso diz", async () => {
  addBusiness();
  reserve(SHOP);
  assert.equal(
    (await notify({ expiration_at_ms: Date.now() + DAY, store: "APP_STORE" }))
      .status,
    200
  );
  assert.equal(getBusiness().plan, "free");
  assert.equal(rowOf(SHOP)!.status, "reserved");
});

test("avisos repetidos ou fora de ordem dão o mesmo resultado", async () => {
  addBusiness();
  setPurchase({ expires_date: inDays(60) });
  await notify({ type: "RENEWAL" });
  const before = getBusiness();
  // O aviso antigo chega depois: a loja continua a dizer que está ativo.
  await notify({ type: "EXPIRATION" });
  await notify({ type: "RENEWAL" });
  assert.deepEqual(getBusiness(), before);
  assert.equal(storeRows().length, 1);
});

test("a compra de um negócio não ativa o plano de outro", async () => {
  addBusiness();
  addBusiness({ id: SECOND, slug: "segunda" });
  setPurchase();
  await notify();
  assert.equal(getBusiness(SHOP).plan, "featured");
  assert.equal(getBusiness(SECOND).plan, "free");
});

/** Compra como na app: pergunta primeiro e paga o produto que o site indicar. */
async function buy(id: string, changes: Record<string, unknown> = {}) {
  const { body } = await ask(id);
  assert.equal(body.canBuy, true);
  setPurchase(changes, id);
  await notify();
  return body.productId as string;
}

const addShops = (count: number) => {
  const ids = Array.from(
    { length: count },
    (_, index) => `10000000-0000-4000-8000-0000000001${String(index).padStart(2, "0")}`
  );
  ids.forEach((id, index) => addBusiness({ id, slug: `loja-${index}` }));
  return ids;
};

test("um dono pode ter o Destaque em vários negócios, cada um com a sua subscrição", async () => {
  const [cafe, shop, gym] = addShops(3);
  assert.deepEqual(
    [await buy(cafe), await buy(shop), await buy(gym)],
    STORE_PRODUCT_IDS.slice(0, 3)
  );
  for (const id of [cafe, shop, gym]) {
    assert.equal(getBusiness(id).plan, "featured");
  }
});

test("renovar, cancelar e reembolsar um negócio não mexe nos outros", async () => {
  const [cafe, shop, gym] = addShops(3);
  await buy(cafe);
  await buy(shop);
  await buy(gym);

  const renewed = inDays(61);
  setPurchase({ expires_date: renewed }, cafe);
  setPurchase({ unsubscribe_detected_at: inDays(0) }, shop);
  setPurchase({ refunded_at: inDays(0) }, gym);
  await notify({ type: "RENEWAL" });

  assert.equal(getBusiness(cafe).end, renewed);
  assert.equal(getBusiness(cafe).cancels, false);
  assert.equal(getBusiness(shop).plan, "featured");
  assert.equal(getBusiness(shop).cancels, true);
  assert.equal(getBusiness(gym).plan, "free");
});

test("ver o estado do plano não ocupa nenhum produto", async () => {
  addBusiness();
  const { body } = await ask(SHOP, OWNER, false);
  assert.deepEqual(body, { canBuy: true, freeMonthEndsAt: null });
  assert.equal(storeRows().length, 0);
});

test("perguntar duas vezes pelo mesmo negócio dá o mesmo produto", async () => {
  const [cafe, shop] = addShops(2);
  const first = (await ask(cafe)).body.productId;
  // Desistiu do pagamento e foi ver o outro negócio.
  assert.notEqual((await ask(shop)).body.productId, first);
  assert.equal((await ask(cafe)).body.productId, first);
  assert.equal(storeRows().length, 2);
});

test("quem volta a comprar depois do fim recebe o mesmo produto", async () => {
  const [cafe, shop] = addShops(2);
  const first = await buy(cafe);
  await buy(shop);
  setPurchase({ expires_date: inDays(-1) }, cafe);
  await notify();
  assert.equal(getBusiness(cafe).plan, "free");
  assert.equal(await buy(cafe), first);
});

test("com todos os produtos em uso, diz que chegou ao limite", async () => {
  const shops = addShops(STORE_PRODUCT_IDS.length + 1);
  const last = shops.pop()!;
  for (const id of shops) await buy(id);
  assert.deepEqual((await ask(last)).body, { canBuy: false, reason: "limit" });

  // Quando um acaba, esse produto fica livre para outro negócio.
  const ended = rowOf(shops[1])!.product_id;
  setPurchase({ expires_date: inDays(-1) }, shops[1]);
  await notify();
  assert.equal((await ask(last)).body.productId, ended);

  // A compra antiga desse produto não conta para o negócio novo.
  await notify();
  assert.equal(getBusiness(last).plan, "free");
  assert.equal(rowOf(last)!.status, "reserved");
  setPurchase({}, last);
  await notify();
  assert.equal(getBusiness(last).plan, "featured");
  assert.equal(getBusiness(shops[1]).plan, "free");
});

test("um pagamento que ficou pendente não perde o produto para outro negócio", async () => {
  const shops = addShops(STORE_PRODUCT_IDS.length + 1);
  const last = shops.pop()!;
  for (const id of shops) await ask(id);
  assert.equal((await ask(last)).body.reason, "limit");
  rowOf(shops[2])!.updated_at = inDays(-8);
  assert.equal((await ask(last)).body.productId, STORE_PRODUCT_IDS[2]);
});

test("o produto de um negócio apagado só fica livre quando a loja deixa de cobrar", async () => {
  const [cafe, shop] = addShops(2);
  const first = await buy(cafe);
  // O que a base de dados faz ao apagar o negócio: `on delete set null`.
  const row = rowOf(cafe)!;
  row.business_id = null;
  db.rows<{ id: string }>("businesses").splice(0, 1);
  assert.notEqual((await ask(shop)).body.productId, first);

  await notify({ type: "RENEWAL" });
  assert.equal(row.status, "active");
  storePurchases.set(OWNER, {
    [first]: { store: "app_store", is_sandbox: false, expires_date: inDays(-1) }
  });
  assert.equal((await notify({ type: "EXPIRATION" })).status, 200);
  assert.equal(
    db.rows<StoreRow>("store_subscriptions").find((item) => item.product_id === first)!.status,
    "canceled"
  );
});

test("a compra de uma pessoa nunca chega aos negócios de outra", async () => {
  addBusiness();
  addBusiness({ id: SECOND, slug: "segunda", user_id: OTHER });
  await ask(SHOP);
  const { body } = await ask(SECOND, OTHER);
  assert.equal(body.productId, STORE_PRODUCT_IDS[0]);
  setPurchase();
  await notify();
  assert.equal(getBusiness(SHOP).plan, "featured");
  assert.equal(getBusiness(SECOND).plan, "free");
});

test("logo depois de pagar, a pergunta da app já confirma a compra, mesmo sem aviso", async () => {
  addBusiness();
  await ask(SHOP);
  setPurchase();
  assert.deepEqual((await ask(SHOP)).body, {
    canBuy: false,
    reason: "already_paid",
    purchase: {
      store: "app_store",
      plan: "featured",
      name: "Destaque",
      status: "active",
      cancelAtPeriodEnd: false,
      canUpgrade: true
    }
  });
  assert.equal(getBusiness().plan, "featured");
});

test("cancelar mantém o Destaque até ao fim do mês pago", async () => {
  addBusiness();
  const { expires_date } = setPurchase({ unsubscribe_detected_at: inDays(0) });
  await notify({ type: "CANCELLATION" });
  assert.deepEqual(getBusiness(), {
    plan: "featured",
    stripe: null,
    status: "active",
    cancels: true,
    end: expires_date
  });
});

test("o fim da subscrição e o reembolso devolvem o negócio ao Gratuito", async () => {
  for (const changes of [
    { expires_date: inDays(-1) },
    { refunded_at: inDays(0) }
  ]) {
    db.reset();
    addBusiness();
    setPurchase();
    await notify();
    setPurchase(changes);
    await notify({ type: "EXPIRATION" });
    assert.deepEqual(getBusiness(), {
      plan: "free",
      stripe: null,
      status: "canceled",
      cancels: false,
      end: null
    });
  }
});

test("com o pagamento em falta, o plano dura enquanto a loja volta a tentar", async () => {
  addBusiness();
  setPurchase();
  await notify();
  const grace = inDays(5);
  setPurchase({
    expires_date: inDays(-1),
    billing_issues_detected_at: inDays(-1),
    grace_period_expires_date: grace
  });
  await notify({ type: "BILLING_ISSUE" });
  assert.equal(getBusiness().plan, "featured");
  assert.equal(getBusiness().status, "past_due");
  assert.equal(getBusiness().end, grace);
});

test("voltar a comprar depois do fim ativa outra vez", async () => {
  addBusiness();
  setPurchase();
  await notify();
  setPurchase({ expires_date: inDays(-1) });
  await notify();
  setPurchase({ expires_date: inDays(30), store_transaction_id: "compra-2" });
  await notify({ type: "RENEWAL" });
  assert.equal(getBusiness().plan, "featured");
});

test("uma compra de teste só conta quando se abre essa porta", async () => {
  addBusiness();
  setPurchase({ is_sandbox: true });
  await notify({ environment: "SANDBOX" });
  assert.equal(getBusiness().plan, "free");
  process.env.STORE_SANDBOX_ENABLED = "true";
  await notify({ environment: "SANDBOX" });
  assert.equal(getBusiness().plan, "featured");
});

test("um produto desconhecido ou partilhado em família não ativa nada", async () => {
  addBusiness();
  const purchase = setPurchase({ ownership_type: "FAMILY_SHARED" });
  await notify();
  storePurchases.set(OWNER, {
    outro_produto: { ...purchase, ownership_type: "PURCHASED" }
  });
  await notify();
  assert.equal(getBusiness().plan, "free");
});

test("comprar durante o mês grátis mantém o plano quando o mês acaba", async () => {
  addBusiness({
    plan: "featured",
    subscription_status: "free_month",
    current_period_end: inDays(-1)
  });
  setPurchase();
  await notify();
  const response = await cron.GET(
    new Request("https://exemplo.pt", { headers: { authorization: "Bearer cron" } })
  );
  assert.equal(response.status, 200);
  assert.equal(getBusiness().plan, "featured");
  assert.equal(getBusiness().status, "active");
});

test("a tarefa diária termina o plano se o aviso do fim se perder", async () => {
  addBusiness();
  setPurchase();
  await notify();
  storeRows()[0].expires_at = inDays(-1);
  setPurchase({ expires_date: inDays(-1) });
  await cron.GET(
    new Request("https://exemplo.pt", { headers: { authorization: "Bearer cron" } })
  );
  assert.equal(getBusiness().plan, "free");
});

test("um aviso de uma conta sem compras guardadas é aceite sem fazer nada", async () => {
  assert.equal((await notify()).status, 200);
  assert.equal((await notify({ app_user_id: "$RCAnonymousID:abc" })).status, 200);
  assert.equal(storeRows().length, 0);
});

test("se a base de dados falhar, a loja repete o aviso e o plano acaba por mudar", async () => {
  addBusiness();
  setPurchase();
  db.failNext("PATCH", "businesses");
  assert.equal((await notify()).status, 500);
  assert.equal((await notify()).status, 200);
  assert.equal(getBusiness().plan, "featured");

  // No fim do plano, a falha também não pode deixar o negócio em destaque.
  setPurchase({ expires_date: inDays(-1) });
  db.failNext("PATCH", "businesses");
  assert.equal((await notify()).status, 500);
  assert.equal((await notify()).status, 200);
  assert.equal(getBusiness().plan, "free");
});

// Premium

/** Uma compra de um produto certo, sem mexer nas outras. */
const pay = (productId: string, changes: Record<string, unknown> = {}) =>
  storePurchases.set(OWNER, {
    ...storePurchases.get(OWNER),
    [productId]: {
      store: "app_store",
      is_sandbox: false,
      expires_date: inDays(30),
      ownership_type: "PURCHASED",
      store_transaction_id: productId,
      ...changes
    }
  });
const askPremium = (id: string) => ask(id, OWNER, true, "premium");

test("os produtos do Premium têm os mesmos números e nomes próprios", () => {
  assert.equal(getStoreProductId("premium", 1), "premium_mensal");
  assert.equal(getStoreProductId("premium", 3), "premium_mensal_3");
  assert.equal(getStoreProductName("premium_mensal_3"), "Premium 3");
  assert.equal(getStoreProductName("destaque_mensal"), "Destaque");
});

test("comprar o Premium na app ativa o Premium", async () => {
  addBusiness();
  const { body } = await askPremium(SHOP);
  assert.deepEqual(body, {
    canBuy: true,
    productId: "premium_mensal",
    freeMonthEndsAt: null
  });
  pay("premium_mensal");
  await notify();
  assert.equal(getBusiness().plan, "premium");
  assert.equal((await askPremium(SHOP)).body.reason, "already_paid");
  assert.equal((await ask(SHOP)).body.reason, "already_paid");
});

test("sem dizer o plano, como nas versões antigas da app, compra-se o Destaque", async () => {
  addBusiness();
  assert.equal((await ask(SHOP)).body.productId, "destaque_mensal");
});

test("passar do Destaque para o Premium troca a subscrição do mesmo negócio", async () => {
  const [cafe, shop] = addShops(2);
  await buy(cafe);
  const old = await buy(shop);
  assert.equal(old, "destaque_mensal_2");

  const { body } = await askPremium(shop);
  assert.equal(body.canBuy, true);
  assert.equal(body.productId, "premium_mensal_2");
  assert.equal(body.replaces, "destaque_mensal_2");
  // Abrir o pagamento e desistir deixa tudo como estava.
  await notify();
  assert.equal(getBusiness(shop).plan, "featured");

  // A loja pode mostrar as duas ativas uns instantes.
  pay("premium_mensal_2");
  await notify({ type: "PRODUCT_CHANGE" });
  assert.equal(getBusiness(shop).plan, "premium");
  assert.equal(getBusiness(cafe).plan, "featured");
  assert.equal(rowOf(shop)!.product_id, "premium_mensal_2");

  // O fim do Destaque antigo não tira o Premium.
  pay("destaque_mensal_2", { expires_date: inDays(-1) });
  await notify({ type: "EXPIRATION" });
  assert.equal(getBusiness(shop).plan, "premium");
  assert.equal(storeRows().length, 2);
});

test("quem passa ao Destaque na loja, ou é reembolsado do Premium, fica com o que paga", async () => {
  addBusiness();
  await askPremium(SHOP);
  pay("premium_mensal");
  await notify();
  pay("premium_mensal", { expires_date: inDays(-1) });
  pay("destaque_mensal");
  await notify({ type: "RENEWAL" });
  assert.equal(getBusiness().plan, "featured");
  pay("destaque_mensal", { refunded_at: inDays(0) });
  await notify({ type: "EXPIRATION" });
  assert.equal(getBusiness().plan, "free");
});

test("não se muda para o Premium com a cobrança falhada ou com as compras fechadas", async () => {
  addBusiness();
  await ask(SHOP);
  pay("destaque_mensal", { billing_issues_detected_at: inDays(0) });
  await notify();
  assert.equal((await askPremium(SHOP)).body.canBuy, false);
  pay("destaque_mensal");
  process.env.STORE_PURCHASES_ENABLED = "false";
  const { body } = await askPremium(SHOP);
  assert.equal(body.canBuy, false);
  assert.equal(body.purchase.canUpgrade, false);
});

test("quem desistiu do Destaque e escolhe o Premium mantém o lugar do negócio", async () => {
  addBusiness();
  await ask(SHOP);
  assert.equal((await askPremium(SHOP)).body.productId, "premium_mensal");
  assert.equal(storeRows().length, 1);
  pay("premium_mensal");
  await notify();
  assert.equal(getBusiness().plan, "premium");
});

test("o limite conta negócios, seja qual for o plano de cada um", async () => {
  const shops = addShops(MAX_STORE_BUSINESSES + 1);
  const last = shops.pop()!;
  for (const [index, id] of shops.entries()) {
    const { body } = await ask(id, OWNER, true, index % 2 ? "premium" : "featured");
    pay(body.productId);
    await notify();
  }
  assert.equal((await ask(last)).body.reason, "limit");
  assert.equal((await askPremium(last)).body.reason, "limit");
});

// Pagar duas vezes

const withStripe = (changes: Record<string, unknown> = {}) => {
  addSubscription("sub_1", FEATURED_PRICE);
  addBusiness({
    plan: "featured",
    stripe_subscription_id: "sub_1",
    subscription_status: "active",
    current_period_end: inDays(10),
    ...changes
  });
};

test("quem já paga no site não pode comprar na app", async () => {
  withStripe();
  const { body } = await ask(SHOP);
  assert.equal(body.canBuy, false);
  assert.equal(body.reason, "already_paid");
});

test("quem paga na app não pode pagar também no site", async () => {
  addBusiness();
  setPurchase();
  await notify();
  signIn(OWNER);
  const response = await activate.POST(
    jsonRequest({ businessId: SHOP, plan: "featured" })
  );
  assert.equal(response.status, 409);
});

test("se mesmo assim houver dois pagamentos, o do site fica e a Montra é avisada uma vez", async () => {
  withStripe();
  const before = getBusiness();
  setPurchase();
  await notify();
  await notify({ type: "RENEWAL" });
  assert.deepEqual(getBusiness(), before);
  assert.equal(emails.length, 1);
  assert.match(emails[0].subject, /duas vezes/);

  // O fim da compra na app não pode tirar o plano a quem paga no site.
  setPurchase({ expires_date: inDays(-1) });
  await notify({ type: "EXPIRATION" });
  assert.deepEqual(getBusiness(), before);
});

test("quem cancelou no site e depois compra na app deixa de ter ligação ao Stripe", async () => {
  withStripe({ plan: "free", subscription_status: "canceled" });
  assert.equal((await ask(SHOP)).body.canBuy, true);
  setPurchase();
  await notify();
  assert.equal(getBusiness().plan, "featured");
  assert.equal(getBusiness().stripe, null);
  assert.equal(stripeCalls.length, 0);
});

test("o site responde se o negócio pode comprar", async () => {
  addBusiness();
  assert.deepEqual((await ask(SHOP)).body, {
    canBuy: true,
    productId: STORE_PRODUCT_IDS[0],
    freeMonthEndsAt: null
  });
  assert.equal((await ask(SHOP, null)).status, 401);
  assert.equal((await ask(SHOP, OTHER)).status, 404);

  process.env.STORE_PURCHASES_ENABLED = "false";
  assert.equal((await ask(SHOP)).body.reason, "closed");
});

test("no mês grátis pode comprar, e a app fica a saber quando o mês acaba", async () => {
  const end = inDays(12);
  addBusiness({
    plan: "featured",
    subscription_status: "free_month",
    current_period_end: end
  });
  const { body } = await ask(SHOP);
  assert.equal(body.canBuy, true);
  assert.equal(body.freeMonthEndsAt, end);
});

test("não pode comprar com a página escondida ou um plano oferecido", async () => {
  addBusiness({ is_visible: false });
  assert.equal((await ask(SHOP)).body.reason, "not_visible");
  db.reset();
  addBusiness({ plan: "premium" });
  assert.equal((await ask(SHOP)).body.reason, "already_paid");
  assert.equal(storeRows().length, 0);
});

test("com a chave da loja de testes, um negócio escondido pode comprar", async () => {
  const key = process.env.REVENUECAT_API_KEY;
  process.env.REVENUECAT_API_KEY = "test_ficticia";
  try {
    addBusiness({ is_visible: false });
    assert.equal((await ask(SHOP)).body.canBuy, true);
  } finally {
    process.env.REVENUECAT_API_KEY = key;
  }
});

test("quando acaba o pagamento do site, o plano passa a ser o da compra na app", async () => {
  withStripe();
  setPurchase();
  await notify();
  const ended = { ...addSubscription("sub_1", FEATURED_PRICE), status: "canceled" };
  const response = await stripeWebhook.POST(
    stripeEvent("customer.subscription.deleted", ended)
  );
  assert.equal(response.status, 200);
  assert.equal(getBusiness().plan, "featured");
  assert.equal(getBusiness().stripe, null);
});

test("sem compra na app, o fim do pagamento do site passa ao Gratuito como antes", async () => {
  withStripe();
  const ended = { ...addSubscription("sub_1", FEATURED_PRICE), status: "canceled" };
  await stripeWebhook.POST(stripeEvent("customer.subscription.deleted", ended));
  assert.equal(getBusiness().plan, "free");
});

// Apagar

test("apagar um negócio comprado na app avisa primeiro que a loja continua a cobrar", async () => {
  addBusiness();
  setPurchase();
  await notify();
  signIn(OWNER);
  const first = await deleteBusiness.DELETE(
    jsonRequest({ businessId: SHOP }, "DELETE")
  );
  assert.equal(first.status, 409);
  const body = await first.json();
  assert.equal(body.code, "STORE_SUBSCRIPTION");
  assert.match(body.error, /App Store/);
  assert.equal(db.rows("businesses").length, 1);

  const second = await deleteBusiness.DELETE(
    jsonRequest({ businessId: SHOP, acceptStoreBilling: true }, "DELETE")
  );
  assert.equal(second.status, 200);
  assert.equal(db.rows("businesses").length, 0);
});

test("apagar a conta também avisa, e com a renovação cancelada apaga logo", async () => {
  const remove = (extra = {}) =>
    deleteAccount.DELETE(
      jsonRequest({ confirmation: "ELIMINAR", ...extra }, "DELETE")
    );
  addBusiness();
  setPurchase({ store: "play_store" });
  await notify();
  signIn(OWNER);
  const first = await remove();
  assert.equal(first.status, 409);
  assert.match((await first.json()).error, /Google Play/);
  assert.equal(db.rows("businesses").length, 1);

  setPurchase({ store: "play_store", unsubscribe_detected_at: inDays(0) });
  await notify();
  await remove();
  assert.equal(db.rows("businesses").length, 0);
});

test("aceitar a cobrança da loja não deixa apagar quem ainda paga no site", async () => {
  withStripe();
  signIn(OWNER);
  const response = await deleteBusiness.DELETE(
    jsonRequest({ businessId: SHOP, acceptStoreBilling: true }, "DELETE")
  );
  assert.equal((await response.json()).code, "ACTIVE_SUBSCRIPTION");
});

test("sem as chaves das lojas, o site nunca lê a tabela nova", async () => {
  delete process.env.REVENUECAT_API_KEY;
  addBusiness();
  signIn(OWNER);
  // Se a lesse antes de a migração existir, o pedido falhava.
  db.failNext("GET", "store_subscriptions");
  const response = await deleteBusiness.DELETE(
    jsonRequest({ businessId: SHOP }, "DELETE")
  );
  assert.equal(response.status, 200);
});

test("a tabela das compras é só do servidor", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const file = readdirSync("supabase/migrations").find((name) =>
    name.includes("store_subscriptions")
  );
  assert.ok(file && existsSync(`supabase/migrations/${file}`));
  const sql = readFileSync(`supabase/migrations/${file}`, "utf8");
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on public\.store_subscriptions from anon, authenticated/);
  assert.doesNotMatch(sql, /create policy|grant/);
});


// O que o dono lê

const bought = {
  plan: "featured",
  stripe_subscription_id: null,
  store_subscription: {
    store: "app_store",
    product_id: "destaque_mensal_2",
    status: "active",
    cancel_at_period_end: false
  }
} as const;

test("a área de cliente diz onde se gere um plano comprado na app", () => {
  assert.match(getStorePlanNotice(bought)!, /App Store.*cancelar a renovação.*«Destaque 2»/);
  assert.match(
    getStorePlanNotice({
      ...bought,
      store_subscription: { ...bought.store_subscription, cancel_at_period_end: true }
    })!,
    /renovação está cancelada/
  );
  // Um plano oferecido pela Montra ou pago no site mantém os textos de sempre.
  assert.equal(getStorePlanNotice({ ...bought, store_subscription: null }), null);
  assert.equal(
    getStorePlanNotice({ ...bought, stripe_subscription_id: "sub_1" }),
    null
  );
  assert.equal(getStorePlanNotice({ ...bought, plan: "free" }), null);
});

test("com várias subscrições no telemóvel, o aviso diz qual se cancela", () => {
  assert.match(getStoreBillingWarning(bought.store_subscription), /«Destaque 2»/);
});
