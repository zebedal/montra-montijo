import "server-only";

import { buildDoublePaymentEmail } from "@/lib/emails/double-payment";
import { MONTRA_EMAIL } from "@/lib/montra-email";
import { sendReservedEmailOnce } from "@/lib/resend/sendReservedEmailOnce";
import { isStoreConfigured } from "@/lib/store/getStoreSubscriptions";
import {
  getCurrentPurchase,
  type RevenueCatSubscriptions,
  type StorePurchase
} from "@/lib/store/store-subscription";
import { hasOngoingSubscription } from "@/lib/stripe/subscription-status";
import { supabaseAdmin } from "@/lib/supabase/admin";

type SavedSubscription = {
  product_id: string;
  business_id: string | null;
  status: "reserved" | StorePurchase["status"];
};

/** O id da conta do dono é o id do cliente no RevenueCat. */
async function getPurchases(userId: string) {
  const response = await fetch(
    `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`,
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
  return subscriber.subscriptions;
}

/** Põe o plano do negócio de acordo com a compra deste produto. */
async function updateBusiness(
  businessId: string,
  saved: SavedSubscription,
  purchase: StorePurchase | null
) {
  const { data: business, error: businessError } = await supabaseAdmin
    .from("businesses")
    .select("id, name, plan, stripe_subscription_id, subscription_status")
    .eq("id", businessId)
    .maybeSingle();
  if (businessError) throw businessError;
  if (!business) return;

  const isActive = Boolean(purchase && purchase.status !== "canceled");

  if (!hasOngoingSubscription(business)) {
    const changes =
      purchase && isActive
        ? {
            plan: purchase.plan,
            stripe_subscription_id: null,
            subscription_status: purchase.status,
            cancel_at_period_end: purchase.cancel_at_period_end,
            current_period_end: purchase.expires_at
          }
        : saved.status !== "canceled"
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
  } else if (purchase && isActive) {
    if (!process.env.ADMIN_USER_ID) {
      throw new Error("Falta a variável ADMIN_USER_ID.");
    }
    await sendReservedEmailOnce({
      emailType: `double_payment:${purchase.store}:${business.stripe_subscription_id}`,
      userId: process.env.ADMIN_USER_ID,
      businessId,
      to: MONTRA_EMAIL,
      message: buildDoublePaymentEmail({
        businessName: business.name,
        store: purchase.store
      })
    });
  }
}

/**
 * Põe os planos dos negócios deste dono de acordo com o que a loja diz neste
 * momento. Pode correr as vezes que for preciso e por qualquer ordem. Se falhar
 * a meio, lança um erro para o aviso ser repetido.
 */
export async function syncStoreSubscriptions(userId: string) {
  const { data, error } = await supabaseAdmin
    .from("store_subscriptions")
    .select("product_id, business_id, status")
    .eq("user_id", userId);
  if (error) throw error;

  // A app só abre o pagamento depois de o site reservar um produto.
  const rows = data as SavedSubscription[];
  if (rows.length === 0) return;

  const subscriptions = await getPurchases(userId);

  for (const saved of rows) {
    const purchase = getCurrentPurchase(subscriptions, saved.product_id, {
      allowSandbox: process.env.STORE_SANDBOX_ENABLED === "true"
    });
    // Ainda não pagou. Uma compra que já acabou era do negócio anterior.
    if (
      saved.status === "reserved" &&
      (!purchase || purchase.status === "canceled")
    ) {
      continue;
    }

    // O plano muda antes do registo: se falhar, o aviso repetido volta a tentar.
    if (saved.business_id) {
      await updateBusiness(saved.business_id, saved, purchase);
    }

    const { error: saveError } = await supabaseAdmin
      .from("store_subscriptions")
      .update({
        ...(purchase
          ? {
              // Ao passar do Destaque para o Premium, ou ao contrário.
              product_id: purchase.product_id,
              store: purchase.store,
              transaction_id: purchase.transaction_id,
              status: purchase.status,
              cancel_at_period_end: purchase.cancel_at_period_end,
              expires_at: purchase.expires_at
            }
          : // A loja deixou de conhecer a compra.
            { status: "canceled", cancel_at_period_end: false }),
        updated_at: new Date().toISOString()
      })
      .eq("user_id", userId)
      .eq("product_id", saved.product_id);
    if (saveError) throw saveError;
  }
}

/** Confirma a compra na app de um negócio, se tiver alguma. */
export async function syncStoreSubscriptionOf(businessId: string) {
  if (!isStoreConfigured()) return;
  const { data, error } = await supabaseAdmin
    .from("store_subscriptions")
    .select("user_id")
    .eq("business_id", businessId)
    .maybeSingle();
  if (error) throw error;
  if (data) await syncStoreSubscriptions(data.user_id);
}

/** Confirma na loja os planos que já deviam ter renovado ou acabado. */
export async function syncOverdueStoreSubscriptions(now = new Date()) {
  const { data, error } = await supabaseAdmin
    .from("store_subscriptions")
    .select("user_id")
    .in("status", ["active", "past_due"])
    .lte("expires_at", now.toISOString());
  if (error) throw error;

  let failed = 0;
  for (const userId of new Set(data.map(({ user_id }) => user_id as string))) {
    try {
      await syncStoreSubscriptions(userId);
    } catch (error) {
      failed += 1;
      console.error("Falhou a confirmação dos planos na loja:", {
        userId,
        error
      });
    }
  }
  return failed;
}
