import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import {
  addSubscription,
  addUser,
  ADMIN_ID,
  db,
  emails,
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

const webhook = loadModule<Route>("app/api/stripe/webhook/route.ts");
const upgrade = loadModule<Route>("app/api/stripe/upgrade-premium/route.ts");

type Business = {
  id: string;
  user_id: string;
  plan: string;
  stripe_subscription_id: string | null;
  subscription_status: string | null;
  cancel_at_period_end: boolean;
  current_period_end: string | null;
};

const OWNER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";

silenceLogs();

beforeEach(() => {
  reset();
  addUser(OWNER, "dono@exemplo.pt");
  addUser(OTHER, "outra@exemplo.pt");
});

function addBusiness(changes: Partial<Business> = {}) {
  db.add("businesses", {
    id: "loja",
    user_id: OWNER,
    name: "Loja de Teste",
    slug: "loja-de-teste",
    email: null,
    plan: "free",
    stripe_subscription_id: null,
    subscription_status: null,
    cancel_at_period_end: false,
    current_period_end: null,
    ...changes
  });
}

function getBusiness() {
  return db.rows<Business>("businesses").find(({ id }) => id === "loja")!;
}

function addPaid(plan: "featured" | "premium", changes: Partial<Business> = {}) {
  addBusiness({
    plan,
    stripe_subscription_id: "sub_1",
    subscription_status: "active",
    ...changes
  });
  return addSubscription(
    "sub_1",
    plan === "premium" ? PREMIUM_PRICE : FEATURED_PRICE
  );
}

function activation(plan: string, subscription = "sub_1") {
  return {
    id: "cs_ativar",
    mode: "subscription",
    status: "complete",
    payment_status: "paid",
    subscription,
    metadata: {
      flow: "activate_existing_business",
      businessId: "loja",
      userId: OWNER,
      plan
    }
  };
}

const publication = {
  id: "cs_publicar",
  mode: "subscription",
  status: "complete",
  payment_status: "paid",
  subscription: "sub_1",
  metadata: { draftId: "rascunho", plan: "premium" }
};

function addDraft() {
  db.add("business_drafts", {
    id: "rascunho",
    user_id: OWNER,
    data: {
      logoUrl: null,
      imageUrls: [],
      form: {
        name: "Padaria Nova",
        category_id: "categoria",
        specialtyIds: [],
        description: "Pão fresco todos os dias.",
        phone: "210000000",
        allowWhatsApp: false,
        hasPhysicalAddress: false,
        street: "",
        number: "",
        postalCode: "",
        city: "Montijo",
        servesAtCustomerLocation: false,
        serviceAreas: [],
        faqs: [],
        services: [
          { name: "Bolos", description: "", priceType: "fixed", price: "12,50" }
        ],
        is24Hours: false,
        openingHours: [
          {
            day: "monday",
            closed: false,
            periods: [{ open: "08:00", close: "19:00" }]
          }
        ]
      }
    }
  });
  db.add("stripe_checkouts", {
    session_id: "cs_publicar",
    draft_id: "rascunho",
    status: "processing",
    business_id: null,
    processed_at: null
  });
}

test("um aviso sem a assinatura do Stripe é recusado", async () => {
  addBusiness();
  const real = stripeEvent("checkout.session.completed", activation("premium"));
  const forged = new Request(real.url, {
    method: "POST",
    body: (await real.text()).replace("premium", "featured"),
    headers: real.headers
  });

  assert.equal((await webhook.POST(forged)).status, 400);
  assert.equal(getBusiness().plan, "free");
});

for (const [plan, price] of [
  ["featured", FEATURED_PRICE],
  ["premium", PREMIUM_PRICE]
]) {
  test(`quem paga o plano ${plan} fica com ele, e só recebe um email`, async () => {
    addBusiness();
    addSubscription("sub_1", price);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await webhook.POST(
        stripeEvent("checkout.session.completed", activation(plan))
      );
      assert.equal(response.status, 200);
    }

    assert.equal(getBusiness().plan, plan);
    assert.equal(getBusiness().stripe_subscription_id, "sub_1");
    assert.equal(getBusiness().current_period_end, "2027-02-01T00:00:00.000Z");
    assert.deepEqual(
      emails.map(({ to }) => to),
      ["dono@exemplo.pt"]
    );
  });
}

test("pagar o Destaque nunca dá o Premium", async () => {
  addBusiness();
  addSubscription("sub_1", FEATURED_PRICE);

  const response = await webhook.POST(
    stripeEvent("checkout.session.completed", activation("premium"))
  );

  assert.equal(response.status, 500);
  assert.equal(getBusiness().plan, "free");
});

test("um aviso antigo não reativa um plano já cancelado", async () => {
  addBusiness();
  addSubscription("sub_1", PREMIUM_PRICE, { status: "canceled" });

  await webhook.POST(
    stripeEvent("checkout.session.completed", activation("premium"))
  );

  assert.equal(getBusiness().plan, "free");
});

test("uma subscrição nova termina a anterior que ficou por pagar", async () => {
  addBusiness({
    stripe_subscription_id: "sub_antiga",
    subscription_status: "unpaid"
  });
  addSubscription("sub_antiga", FEATURED_PRICE, { status: "unpaid" });
  addSubscription("sub_1", FEATURED_PRICE);

  await webhook.POST(
    stripeEvent("checkout.session.completed", activation("featured"))
  );

  assert.equal(getBusiness().stripe_subscription_id, "sub_1");
  assert.deepEqual(
    stripeCalls.map(({ action, id }) => [action, id]),
    [["cancel", "sub_antiga"]]
  );
});

test("um negócio novo já pago é publicado uma só vez", async () => {
  addDraft();
  addSubscription("sub_1", PREMIUM_PRICE);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await webhook.POST(
      stripeEvent("checkout.session.completed", publication)
    );
    assert.equal(response.status, 200);
  }

  const [business, ...others] = db.rows<Business>("businesses");
  assert.equal(others.length, 0);
  assert.equal(business.plan, "premium");
  assert.equal(business.user_id, OWNER);
  assert.equal(business.stripe_subscription_id, "sub_1");
  assert.equal(db.rows("business_hours").length, 1);
  assert.equal(db.rows<{ price: number }>("business_services")[0].price, 12.5);
  // Um email para o dono e um aviso para a Montra.
  assert.equal(emails.length, 2);
});

test("publicar com a conta da Montra não envia o convite ao negócio", async () => {
  addDraft();
  const [draft] = db.rows<{
    user_id: string;
    data: { form: Record<string, unknown> };
  }>("business_drafts");
  draft.user_id = ADMIN_ID;
  draft.data.form.email = "negocio@exemplo.pt";
  addSubscription("sub_1", PREMIUM_PRICE);

  const response = await webhook.POST(
    stripeEvent("checkout.session.completed", publication)
  );

  assert.equal(response.status, 200);
  assert.equal(db.rows("businesses").length, 1);
  assert.ok(emails.length > 0);
  assert.ok(emails.every(({ to }) => ![to].flat().includes("negocio@exemplo.pt")));
});

test("dois avisos ao mesmo tempo não publicam o negócio duas vezes", async () => {
  addDraft();
  addSubscription("sub_1", PREMIUM_PRICE);

  await Promise.all(
    [1, 2].map(() =>
      webhook.POST(stripeEvent("checkout.session.completed", publication))
    )
  );

  assert.equal(db.rows("businesses").length, 1);
});

test("se a publicação falhar a meio, a nova tentativa resolve", async () => {
  addDraft();
  addSubscription("sub_1", PREMIUM_PRICE);
  db.failNext("POST", "business_hours");

  const failed = await webhook.POST(
    stripeEvent("checkout.session.completed", publication)
  );
  assert.equal(failed.status, 500);
  assert.equal(db.rows("businesses").length, 0);

  const retried = await webhook.POST(
    stripeEvent("checkout.session.completed", publication)
  );
  assert.equal(retried.status, 200);
  assert.equal(db.rows("businesses").length, 1);
});

test("com a mensalidade em atraso mantém o plano e recebe um só aviso", async () => {
  const subscription = addPaid("featured");
  const late = { ...subscription, status: "past_due" };

  await webhook.POST(stripeEvent("customer.subscription.updated", late));
  await webhook.POST(stripeEvent("customer.subscription.updated", late));

  assert.equal(getBusiness().plan, "featured");
  assert.equal(getBusiness().subscription_status, "past_due");
  assert.equal(emails.length, 1);
});

test("sem pagamento, o plano passa a Gratuito", async () => {
  const subscription = addPaid("premium");

  await webhook.POST(
    stripeEvent("customer.subscription.updated", {
      ...subscription,
      status: "unpaid"
    })
  );

  assert.equal(getBusiness().plan, "free");
});

test("cancelar a renovação mantém o plano até ao fim do período", async () => {
  const subscription = addPaid("premium");

  await webhook.POST(
    stripeEvent("customer.subscription.updated", {
      ...subscription,
      cancel_at_period_end: true
    })
  );

  assert.equal(getBusiness().plan, "premium");
  assert.equal(getBusiness().cancel_at_period_end, true);
});

test("quando a subscrição acaba, só esse negócio volta ao Gratuito", async () => {
  const subscription = addPaid("premium");
  db.add("businesses", {
    id: "vizinha",
    user_id: OTHER,
    slug: "vizinha",
    plan: "premium",
    stripe_subscription_id: "sub_2"
  });

  await webhook.POST(
    stripeEvent("customer.subscription.deleted", {
      ...subscription,
      status: "canceled"
    })
  );

  assert.equal(getBusiness().plan, "free");
  assert.equal(getBusiness().current_period_end, null);
  assert.equal(
    db.rows<Business>("businesses").find(({ id }) => id === "vizinha")?.plan,
    "premium"
  );
  assert.equal(emails.length, 1);
});

test("o fim de uma subscrição antiga não tira o plano à nova", async () => {
  addPaid("premium");
  const old = addSubscription("sub_antiga", FEATURED_PRICE, {
    status: "canceled"
  });

  await webhook.POST(stripeEvent("customer.subscription.deleted", old));

  assert.equal(getBusiness().plan, "premium");
});

test("um primeiro débito recusado termina a subscrição", async () => {
  addPaid("featured");

  await webhook.POST(
    stripeEvent("checkout.session.async_payment_failed", activation("featured"))
  );

  assert.deepEqual(
    stripeCalls.map(({ action, id }) => [action, id]),
    [["cancel", "sub_1"]]
  );
});

test("quem paga o Destaque sobe para Premium na mesma subscrição", async () => {
  addPaid("featured");
  signIn(OWNER);

  const response = await upgrade.POST(jsonRequest({ businessId: "loja" }));

  assert.equal(response.status, 200);
  assert.equal(getBusiness().plan, "premium");
  assert.equal(getBusiness().stripe_subscription_id, "sub_1");
  assert.equal(stripeCalls.length, 1);
});

test("quem cancelou a renovação não paga a subida para Premium", async () => {
  addPaid("featured", { cancel_at_period_end: true });
  signIn(OWNER);

  const response = await upgrade.POST(jsonRequest({ businessId: "loja" }));

  assert.equal(response.status, 409);
  assert.equal(getBusiness().plan, "featured");
  assert.equal(stripeCalls.length, 0);
});

test("ninguém muda o plano do negócio de outra pessoa", async () => {
  addPaid("featured");
  signIn(OTHER);

  const response = await upgrade.POST(jsonRequest({ businessId: "loja" }));

  assert.equal(response.status, 404);
  assert.equal(stripeCalls.length, 0);
});
