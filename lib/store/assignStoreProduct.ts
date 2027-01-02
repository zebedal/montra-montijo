import "server-only";

import { STORE_PRODUCT_IDS } from "@/lib/store/store-subscription";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** Um pagamento em dinheiro na Google Play pode demorar dias a confirmar. */
const RESERVATION_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Escolhe o produto com que este negócio paga e guarda a escolha, para a compra
 * ficar ligada a ele. Devolve `null` se os outros negócios do dono já usam todos.
 */
export async function assignStoreProduct(
  userId: string,
  businessId: string,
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

  const unused = STORE_PRODUCT_IDS.find(
    (id) => !rows.some(({ product_id }) => product_id === id)
  );
  const own = rows.find(({ business_id }) => business_id === businessId);

  if (!own && unused) {
    // Dois pedidos ao mesmo tempo: a chave da tabela só deixa passar um.
    const { error: insertError } = await supabaseAdmin
      .from("store_subscriptions")
      .insert({ user_id: userId, product_id: unused, ...reservation });
    if (insertError) throw insertError;
    return unused;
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

  const { error: updateError } = await supabaseAdmin
    .from("store_subscriptions")
    .update(reservation)
    .eq("user_id", userId)
    .eq("product_id", reusable.product_id);
  if (updateError) throw updateError;
  return reusable.product_id;
}
