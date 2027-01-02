import "server-only";

import { buildDoublePaymentEmail } from "@/lib/emails/double-payment";
import { MONTRA_EMAIL } from "@/lib/montra-email";
import { sendReservedEmailOnce } from "@/lib/resend/sendReservedEmailOnce";
import {
  getCurrentPurchase,
  type RevenueCatSubscriptions
} from "@/lib/store/store-subscription";
import { hasOngoingSubscription } from "@/lib/stripe/subscription-status";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** O id do negócio é o id do cliente no RevenueCat. */
async function getStorePurchase(businessId: string) {
  const response = await fetch(
    `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(businessId)}`,
    {
      headers: { Authorization: `Bearer ${process.env.REVENUECAT_API_KEY}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000)
    }
  );
  if (!response.ok) {
    throw new Error(`O RevenueCat respondeu ${response.status}.`);
  }
  const { subscriber } = (await response.json()) as {
    subscriber: { subscriptions: RevenueCatSubscriptions };
  };
  return getCurrentPurchase(subscriber.subscriptions, {
    allowSandbox: process.env.STORE_SANDBOX_ENABLED === "true"
  });
}

/**
 * Põe o plano do negócio de acordo com o que a loja diz neste momento. Pode
 * correr as vezes que for preciso e por qualquer ordem. Se falhar a meio, lança
 * um erro para o aviso ser repetido.
 */
export async function syncStoreSubscription(businessId: string) {
  const { data: business, error: businessError } = await supabaseAdmin
    .from("businesses")
    .select(
      "id, user_id, name, plan, stripe_subscription_id, subscription_status"
    )
    .eq("id", businessId)
    .maybeSingle();
  if (businessError) throw businessError;
  if (!business) return;

  const { data: saved, error: savedError } = await supabaseAdmin
    .from("store_subscriptions")
    .select("store, status, product_id, transaction_id, expires_at")
    .eq("business_id", businessId)
    .maybeSingle();
  if (savedError) throw savedError;

  const purchase = await getStorePurchase(businessId);
  // Nunca houve uma compra que conte para este negócio.
  if (!purchase && !saved) return;

  const isActive = Boolean(purchase && purchase.status !== "canceled");
  const paysOnSite = hasOngoingSubscription(business);

  // O plano muda antes do registo: se falhar, o aviso repetido volta a tentar.
  if (!paysOnSite) {
    const changes =
      purchase && isActive
        ? {
            plan: purchase.plan,
            stripe_subscription_id: null,
            subscription_status: purchase.status,
            cancel_at_period_end: purchase.cancel_at_period_end,
            current_period_end: purchase.expires_at
          }
        : saved && saved.status !== "canceled"
          ? {
              plan: "free",
              subscription_status: "canceled",
              cancel_at_period_end: false,
              current_period_end: null
            }
          : null;

    if (changes) {
      const { error } = await supabaseAdmin
        .from("businesses")
        .update(changes)
        .eq("id", businessId);
      if (error) throw error;
    }
  } else if (isActive) {
    if (!process.env.ADMIN_USER_ID) {
      throw new Error("Falta a variável ADMIN_USER_ID.");
    }
    await sendReservedEmailOnce({
      emailType: `double_payment:${purchase!.store}:${business.stripe_subscription_id}`,
      userId: process.env.ADMIN_USER_ID,
      businessId,
      to: MONTRA_EMAIL,
      message: buildDoublePaymentEmail({
        businessName: business.name,
        store: purchase!.store
      })
    });
  }

  const { error: saveError } = await supabaseAdmin
    .from("store_subscriptions")
    .upsert(
      {
        business_id: businessId,
        ...(purchase
          ? {
              store: purchase.store,
              product_id: purchase.product_id,
              transaction_id: purchase.transaction_id,
              status: purchase.status,
              cancel_at_period_end: purchase.cancel_at_period_end,
              expires_at: purchase.expires_at
            }
          : // A loja passou a compra para outro negócio.
            { ...saved, status: "canceled", cancel_at_period_end: false }),
        updated_at: new Date().toISOString()
      },
      { onConflict: "business_id" }
    );
  if (saveError) throw saveError;
}

/** Confirma na loja os planos que já deviam ter renovado ou acabado. */
export async function syncOverdueStoreSubscriptions(now = new Date()) {
  const { data, error } = await supabaseAdmin
    .from("store_subscriptions")
    .select("business_id")
    .neq("status", "canceled")
    .lte("expires_at", now.toISOString());
  if (error) throw error;

  let failed = 0;
  for (const { business_id } of data) {
    try {
      await syncStoreSubscription(business_id);
    } catch (error) {
      failed += 1;
      console.error("Falhou a confirmação de um plano na loja:", {
        businessId: business_id,
        error
      });
    }
  }
  return failed;
}
