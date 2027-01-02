import "server-only";

import type { PaidBusinessPlan } from "@/lib/business-plan";
import {
  getStoreProduct,
  getStoreProductId,
  MAX_STORE_BUSINESSES
} from "@/lib/store/store-subscription";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** Um pagamento em dinheiro na Google Play pode demorar dias a confirmar. */
const RESERVATION_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Escolhe o produto com que este negócio paga e guarda a escolha, para a compra
 * ficar ligada a ele. Quem já paga e muda de plano mantém o número do negócio.
 * Devolve `null` se os outros negócios do dono já usam todos.
 */
export async function assignStoreProduct(
  userId: string,
  businessId: string,
  plan: PaidBusinessPlan,
  now = new Date()
): Promise<string | null> {
  const { data: rows, error } = await supabaseAdmin
    .from("store_subscriptions")
    .select("product_id, business_id, status, updated_at")
    .eq("user_id", userId);
  if (error) throw error;

  const reservation = {
    business_id: businessId,
    status: "reserved",
    store: null,
    transaction_id: null,
    cancel_at_period_end: false,
    expires_at: null,
    updated_at: now.toISOString()
  };

  const used = rows.map(({ product_id }) => getStoreProduct(product_id).slot);
  const unused = Array.from(
    { length: MAX_STORE_BUSINESSES },
    (_, index) => index + 1
  ).find((slot) => !used.includes(slot));
  const own = rows.find(({ business_id }) => business_id === businessId);

  // Está a mudar de plano: o que já paga só muda quando a loja confirmar.
  if (own && (own.status === "active" || own.status === "past_due")) {
    return getStoreProductId(plan, getStoreProduct(own.product_id).slot);
  }

  if (!own && unused) {
    const productId = getStoreProductId(plan, unused);
    // Dois pedidos ao mesmo tempo: a chave da tabela só deixa passar um.
    const { error: insertError } = await supabaseAdmin
      .from("store_subscriptions")
      .insert({ user_id: userId, product_id: productId, ...reservation });
    if (insertError) throw insertError;
    return productId;
  }

  // Sem produtos por usar, serve o que está livre há mais tempo.
  const reusable =
    own ??
    rows
      .filter(
        ({ status, updated_at }) =>
          status === "canceled" ||
          (status === "reserved" &&
            Date.parse(updated_at) < now.getTime() - RESERVATION_MS)
      )
      .sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at))[0];
  if (!reusable) return null;

  const productId = getStoreProductId(
    plan,
    getStoreProduct(reusable.product_id).slot
  );
  const { error: updateError } = await supabaseAdmin
    .from("store_subscriptions")
    .update({ ...reservation, product_id: productId })
    .eq("user_id", userId)
    .eq("product_id", reusable.product_id);
  if (updateError) throw updateError;
  return productId;
}
