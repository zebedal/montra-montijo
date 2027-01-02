import "server-only";

import type { StoreSubscription } from "@/lib/store/store-subscription";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** Sem a chave, o site funciona como antes e nunca lê a tabela das compras. */
export function isStoreConfigured() {
  return Boolean(process.env.REVENUECAT_API_KEY);
}

/**
 * Com a chave da loja de testes ninguém paga, e pode comprar-se para um negócio
 * escondido: assim testa-se sem pôr nada no site. As chaves das lojas nunca
 * começam assim.
 */
export function isTestStore() {
  return Boolean(process.env.REVENUECAT_API_KEY?.startsWith("test_"));
}

/** Abre a compra na app e mostra-a nos textos legais. */
export function areStorePurchasesOpen() {
  return isStoreConfigured() && process.env.STORE_PURCHASES_ENABLED === "true";
}

/** As compras feitas na app, por negócio. */
export async function getStoreSubscriptions(businessIds: string[]) {
  const found = new Map<string, StoreSubscription>();
  if (!isStoreConfigured() || businessIds.length === 0) return found;

  const { data, error } = await supabaseAdmin
    .from("store_subscriptions")
    .select("business_id, store, product_id, status, cancel_at_period_end")
    .in("business_id", businessIds)
    // Um produto reservado ainda não foi pago.
    .neq("status", "reserved");
  if (error) throw error;

  for (const { business_id, ...subscription } of data) {
    found.set(business_id, subscription as StoreSubscription);
  }
  return found;
}

/** Junta a cada negócio a sua compra. Se a leitura falhar, a página abre na mesma. */
export async function withStoreSubscriptions<T extends { id: string }>(
  businesses: T[]
) {
  const purchases = await getStoreSubscriptions(
    businesses.map(({ id }) => id)
  ).catch((error) => {
    console.error("Erro ao obter as compras feitas na app:", error);
    return new Map<string, StoreSubscription>();
  });
  return businesses.map((business) => ({
    ...business,
    store_subscription: purchases.get(business.id) ?? null
  }));
}
