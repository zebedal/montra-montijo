import "server-only";

import type Stripe from "stripe";

import { stripe } from "@/lib/stripe/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const UPDATE_PAYMENT_METHOD_FLOW = "update_payment_method";

/** Passa a cobrar a subscrição no método que o dono acabou de guardar. */
export async function updateSubscriptionPaymentMethod(
  session: Stripe.Checkout.Session
) {
  const businessId = session.metadata?.businessId;
  const subscriptionId = session.metadata?.subscriptionId;
  const setupIntentId =
    typeof session.setup_intent === "string"
      ? session.setup_intent
      : session.setup_intent?.id;

  if (!businessId || !subscriptionId || !setupIntentId) {
    throw new Error("Dados da troca do método de pagamento inválidos.");
  }

  const { data: business, error } = await supabaseAdmin
    .from("businesses")
    .select("stripe_subscription_id, subscription_status")
    .eq("id", businessId)
    .maybeSingle();
  if (error) throw error;

  // Entretanto a subscrição pode ter terminado ou sido substituída.
  if (
    business?.stripe_subscription_id !== subscriptionId ||
    business.subscription_status === "canceled"
  ) {
    return;
  }

  const setupIntent = await stripe.setupIntents.retrieve(setupIntentId);
  const paymentMethodId =
    typeof setupIntent.payment_method === "string"
      ? setupIntent.payment_method
      : setupIntent.payment_method?.id;
  if (!paymentMethodId) {
    throw new Error("O Stripe não devolveu o novo método de pagamento.");
  }

  const subscription = await stripe.subscriptions.update(subscriptionId, {
    default_payment_method: paymentMethodId,
    expand: ["latest_invoice"]
  });

  const invoice = subscription.latest_invoice;
  if (
    subscription.status === "past_due" &&
    invoice &&
    typeof invoice !== "string" &&
    invoice.status === "open" &&
    invoice.id
  ) {
    try {
      await stripe.invoices.pay(invoice.id, {
        payment_method: paymentMethodId
      });
    } catch (paymentError) {
      // O método ficou guardado e o Stripe volta a tentar a cobrança.
      console.error("O pagamento em falta voltou a falhar:", paymentError);
    }
  }
}
