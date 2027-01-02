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

import { getStorePlanNotice } from "../lib/store/store-subscription";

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
  storePurchases.set(id, { destaque_mensal: purchase });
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
        event: { type: "INITIAL_PURCHASE", app_user_id: SHOP, ...event }
      }),
      headers: authorization ? { authorization } : {}
    })
  );

const ask = async (businessId: string, user: string | null = OWNER) => {
  const response = await check.POST(
    jsonRequest({ businessId }, "POST", user ? signInToApp(user) : undefined)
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
  assert.equal(
    (await notify({ expiration_at_ms: Date.now() + DAY, store: "APP_STORE" }))
      .status,
    200
  );
  assert.equal(getBusiness().plan, "free");
  assert.equal(storeRows().length, 0);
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

test("quando a loja passa a compra para outro negócio, só um fica com o plano", async () => {
  addBusiness();
  addBusiness({ id: SECOND, slug: "segunda" });
  setPurchase();
  await notify();
  storePurchases.delete(SHOP);
  setPurchase({}, SECOND);
  await notify({
    type: "TRANSFER",
    app_user_id: undefined,
    transferred_from: [SHOP],
    transferred_to: [SECOND]
  });
  assert.equal(getBusiness(SHOP).plan, "free");
  assert.equal(getBusiness(SECOND).plan, "featured");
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
  storePurchases.set(SHOP, {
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

test("um aviso de um negócio já apagado é aceite sem fazer nada", async () => {
  setPurchase();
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
  assert.deepEqual((await ask(SHOP)).body, { canBuy: true, freeMonthEndsAt: null });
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
  assert.deepEqual((await ask(SHOP)).body, { canBuy: true, freeMonthEndsAt: end });
});

test("não pode comprar com a página escondida, um plano oferecido ou outra compra na app", async () => {
  addBusiness({ is_visible: false });
  assert.equal((await ask(SHOP)).body.reason, "not_visible");
  db.reset();
  addBusiness({ plan: "premium" });
  assert.equal((await ask(SHOP)).body.reason, "already_paid");

  // A mesma conta da loja só pode ter uma subscrição de cada produto.
  db.reset();
  addBusiness();
  addBusiness({ id: SECOND, slug: "segunda" });
  setPurchase();
  await notify();
  assert.equal((await ask(SECOND)).body.reason, "other_business");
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
    status: "active",
    cancel_at_period_end: false
  }
} as const;

test("a área de cliente diz onde se gere um plano comprado na app", () => {
  assert.match(getStorePlanNotice(bought)!, /App Store.*cancelar a renovação/);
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
