import "server-only";

import type Stripe from "stripe";

import { stripe } from "@/lib/stripe/server";
import { hasSubscriptionToCancel } from "@/lib/stripe/subscription-status";

/**
 * Fecha os pagamentos que ficaram a meio, para ninguém pagar por uma conta já
 * apagada. Devolve `false` se algum já foi pago e a subscrição está ativa.
 */
export async function closeUnfinishedCheckouts(sessionIds: string[]) {
  const results = await Promise.all(sessionIds.map(closeCheckout));

  return results.every(Boolean);
}

async function closeCheckout(sessionId: string) {
  let session: Stripe.Checkout.Session;

  try {
    session = await stripe.checkout.sessions.retrieve(sessionId);
  } catch (error) {
    // Sessões antigas, por exemplo de outra conta do Stripe, já não se pagam.
    if ((error as { code?: string }).code === "resource_missing") return true;
    throw error;
  }

  if (session.status === "open") {
    await stripe.checkout.sessions.expire(sessionId);
    return true;
  }

  const subscriptionId =
    typeof session.subscription === "string"
      ? session.subscription
      : session.subscription?.id;
  if (!subscriptionId) return true;

  const subscription = await stripe.subscriptions.retrieve(subscriptionId);

  return !hasSubscriptionToCancel({
    plan: "",
    stripe_subscription_id: subscription.id,
    subscription_status: subscription.status
  });
}
