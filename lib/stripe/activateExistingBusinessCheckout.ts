import "server-only";

import type Stripe from "stripe";

import { stripe } from "@/lib/stripe/server";
import { resetSubscriptionEmails } from "@/lib/resend/resetSubscriptionEmails";
import { sendPlanActivatedEmailOnce } from "@/lib/resend/sendPlanActivatedEmailOnce";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { PaidBusinessPlan } from "@/lib/business-plan";
import {
  canActivateFromCheckout,
  hasSubscriptionToCancel,
  isCheckoutPaymentAccepted
} from "@/lib/stripe/subscription-status";
import { getBusinessPlanFromPriceId } from "@/lib/stripe/businessPlanPrices";

export async function activateExistingBusinessCheckout(
  session: Stripe.Checkout.Session
) {
  const businessId = session.metadata?.businessId;
  const userId = session.metadata?.userId;
  const requestedPlan: PaidBusinessPlan =
    session.metadata?.plan === "premium" ? "premium" : "featured";

  if (
    session.metadata?.flow !== "activate_existing_business" ||
    !businessId ||
    !userId
  ) {
    throw new Error("Metadata da ativação Premium inválida.");
  }

  if (session.mode !== "subscription") {
    throw new Error("A sessão de ativação não é uma subscrição.");
  }

  if (!isCheckoutPaymentAccepted(session)) {
    throw new Error("O pagamento da ativação Premium ainda não foi confirmado.");
  }

  const subscriptionId =
    typeof session.subscription === "string"
      ? session.subscription
      : session.subscription?.id;

  if (!subscriptionId) {
    throw new Error("A sessão não contém uma subscrição.");
  }

  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const plan = getBusinessPlanFromPriceId(
    subscription.items.data[0]?.price.id
  );

  if (!plan || plan !== requestedPlan) {
    throw new Error("O preço da subscrição não corresponde ao plano escolhido.");
  }

  if (!canActivateFromCheckout(subscription.status)) {
    throw new Error("A subscrição deste pagamento já não está ativa.");
  }

  const periodEnd = subscription.items.data[0]?.current_period_end;
  const currentPeriodEnd = periodEnd
    ? new Date(periodEnd * 1000).toISOString()
    : null;

  const { data: currentBusiness, error: currentBusinessError } =
    await supabaseAdmin
      .from("businesses")
      .select("id, slug, plan, stripe_subscription_id, subscription_status")
      .eq("id", businessId)
      .eq("user_id", userId)
      .maybeSingle();

  if (currentBusinessError) throw currentBusinessError;
  if (!currentBusiness) throw new Error("Negócio da ativação não encontrado.");

  if (
    currentBusiness.plan === plan &&
    currentBusiness.stripe_subscription_id === subscription.id
  ) {
    return currentBusiness;
  }

  const { data: activatedBusiness, error: updateError } = await supabaseAdmin
    .from("businesses")
    .update({
      plan,
      stripe_subscription_id: subscription.id,
      subscription_status: subscription.status,
      cancel_at_period_end: subscription.cancel_at_period_end,
      current_period_end: currentPeriodEnd
    })
    .eq("id", businessId)
    .eq("user_id", userId)
    .select("id, slug, plan, stripe_subscription_id")
    .single();

  if (updateError) throw updateError;

  await resetSubscriptionEmails(businessId, [
    "subscription_cancellation_scheduled",
    "subscription_cancelled"
  ]);

  // Uma subscrição anterior por pagar não pode ficar aberta a par da nova.
  if (
    currentBusiness.stripe_subscription_id &&
    currentBusiness.stripe_subscription_id !== subscription.id &&
    hasSubscriptionToCancel(currentBusiness)
  ) {
    try {
      await stripe.subscriptions.cancel(currentBusiness.stripe_subscription_id);
    } catch (error) {
      console.error("Não foi possível terminar a subscrição anterior:", error);
    }
  }

  await sendPlanActivatedEmailOnce({
    businessId,
    subscriptionId: subscription.id,
    plan,
    currentPeriodEnd
  });

  return activatedBusiness;
}
