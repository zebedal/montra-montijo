import type { PaidBusinessPlan } from "@/lib/business-plan";

/**
 * Os produtos do Destaque na App Store, na Google Play e no RevenueCat. São
 * todos iguais: as lojas só deixam ter uma subscrição ativa de cada um, por isso
 * cada negócio do mesmo dono usa o seu. Para permitir mais negócios, cria-se o
 * produto nas lojas e junta-se aqui o id.
 */
export const STORE_PRODUCT_IDS = [
  "destaque_mensal",
  "destaque_mensal_2",
  "destaque_mensal_3",
  "destaque_mensal_4",
  "destaque_mensal_5"
];

const STORE_PLAN: PaidBusinessPlan = "featured";

/** O nome do produto na lista de subscrições do telemóvel. */
export function getStoreProductName(productId: string) {
  const number = productId.match(/_(\d+)$/)?.[1];
  return number ? `Destaque ${number}` : "Destaque";
}

const STORES = {
  app_store: "App Store",
  play_store: "Google Play",
  /** Compras simuladas, sem contas nas lojas. Contam como testes. */
  test_store: "loja de testes"
} as const;

export type Store = keyof typeof STORES;

export type StoreSubscription = {
  store: Store;
  product_id: string;
  status: "active" | "past_due" | "canceled";
  cancel_at_period_end: boolean;
};

export type StorePurchase = StoreSubscription & {
  plan: PaidBusinessPlan;
  transaction_id: string | null;
  expires_at: string;
};

/** Uma compra como o RevenueCat a descreve em `GET /v1/subscribers/{id}`. */
type RevenueCatSubscription = {
  store: string;
  is_sandbox: boolean;
  ownership_type?: string | null;
  expires_date: string | null;
  grace_period_expires_date?: string | null;
  unsubscribe_detected_at?: string | null;
  billing_issues_detected_at?: string | null;
  refunded_at?: string | null;
  store_transaction_id?: string | number | null;
};

export type RevenueCatSubscriptions = Record<string, RevenueCatSubscription>;

const isStore = (store: string): store is Store => store in STORES;

export function getStoreLabel(store: Store) {
  return STORES[store];
}

/** A compra deste produto. Se houver nas duas lojas, conta a que acaba mais tarde. */
export function getCurrentPurchase(
  subscriptions: RevenueCatSubscriptions,
  productId: string,
  { now = new Date(), allowSandbox = false } = {}
): StorePurchase | null {
  const purchases: StorePurchase[] = [];

  for (const [id, item] of Object.entries(subscriptions)) {
    // Na Google Play, o id pode trazer também o do plano base.
    if (
      id.split(":")[0] !== productId ||
      !isStore(item.store) ||
      !item.expires_date ||
      (item.ownership_type && item.ownership_type !== "PURCHASED") ||
      ((item.is_sandbox || item.store === "test_store") && !allowSandbox)
    ) {
      continue;
    }

    // Enquanto a loja volta a tentar a cobrança, o plano mantém-se.
    const end = Math.max(
      Date.parse(item.expires_date),
      item.grace_period_expires_date
        ? Date.parse(item.grace_period_expires_date)
        : 0
    );
    const isOver = Boolean(item.refunded_at) || end <= now.getTime();

    purchases.push({
      plan: STORE_PLAN,
      store: item.store,
      product_id: productId,
      transaction_id: item.store_transaction_id
        ? String(item.store_transaction_id)
        : null,
      status: isOver
        ? "canceled"
        : item.billing_issues_detected_at
          ? "past_due"
          : "active",
      cancel_at_period_end: !isOver && Boolean(item.unsubscribe_detected_at),
      expires_at: new Date(end).toISOString()
    });
  }

  const isOver = ({ status }: StorePurchase) => Number(status === "canceled");
  return (
    purchases.sort(
      (a, b) =>
        isOver(a) - isOver(b) ||
        Date.parse(b.expires_at) - Date.parse(a.expires_at)
    )[0] ?? null
  );
}

/** A loja volta a cobrar se o dono não cancelar. O site não o pode fazer por ele. */
export function hasStoreRenewal(
  subscription: StoreSubscription | null | undefined
): subscription is StoreSubscription {
  return Boolean(
    subscription &&
      subscription.status !== "canceled" &&
      !subscription.cancel_at_period_end
  );
}

/** O que a área de cliente diz de um plano comprado na app. Sem compra, `null`. */
export function getStorePlanNotice(business: {
  plan: string;
  stripe_subscription_id?: string | null;
  store_subscription?: StoreSubscription | null;
}) {
  const purchase = business.store_subscription;
  if (
    !purchase ||
    purchase.status === "canceled" ||
    business.plan === "free" ||
    business.stripe_subscription_id
  ) {
    return null;
  }

  const store = getStoreLabel(purchase.store);
  const name = `«${getStoreProductName(purchase.product_id)}»`;
  if (purchase.status === "past_due") {
    return `Este plano foi comprado na app. A ${store} não conseguiu cobrar a última mensalidade: atualize o pagamento no telemóvel para manter o plano.`;
  }
  return purchase.cancel_at_period_end
    ? `Este plano foi comprado na app, pela ${store}, e a renovação está cancelada. Para a reativar, abra as subscrições do telemóvel e escolha ${name}.`
    : `Este plano foi comprado na app, pela ${store}. Para cancelar a renovação, abra as subscrições do telemóvel e escolha ${name}.`;
}

export function getStoreBillingWarning({
  store,
  product_id
}: Pick<StoreSubscription, "store" | "product_id">) {
  return `O plano foi comprado na app e a cobrança é feita pela ${getStoreLabel(store)}. Cancele-o primeiro nas subscrições do telemóvel, onde aparece como «${getStoreProductName(product_id)}». Se apagar antes de cancelar, as cobranças continuam.`;
}

/** As contas a que um aviso do RevenueCat diz respeito. */
export function getNotifiedUserIds(event: Record<string, unknown>) {
  const ids = [
    event.app_user_id,
    event.original_app_user_id,
    event.aliases,
    event.transferred_from,
    event.transferred_to
  ].flat();

  return [
    ...new Set(
      ids.filter(
        (id): id is string =>
          typeof id === "string" &&
          /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)
      )
    )
  ];
}
