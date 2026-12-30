import type { BusinessPlan, PaidBusinessPlan } from "@/lib/business-plan";

type BusinessSubscription = {
  plan: string;
  stripe_subscription_id?: string | null;
  subscription_status?: string | null;
  cancel_at_period_end?: boolean | null;
};

/** `past_due` mantém o plano enquanto o Stripe volta a tentar a cobrança. */
const PLAN_GRANTING_STATUSES = ["active", "trialing", "past_due"];
const ENDED_STATUSES = ["canceled", "incomplete_expired"];

export function getPlanForSubscriptionStatus(
  status: string,
  paidPlan: PaidBusinessPlan
): BusinessPlan {
  return PLAN_GRANTING_STATUSES.includes(status) ? paidPlan : "free";
}

/** Um checkout antigo já pago só pode ativar o plano se a subscrição estiver ativa. */
export function canActivateFromCheckout(status: string) {
  return status === "active" || status === "trialing";
}

export function hasSubscriptionToCancel(business: BusinessSubscription) {
  return Boolean(
    business.stripe_subscription_id &&
      !ENDED_STATUSES.includes(business.subscription_status ?? "")
  );
}

function hasOngoingSubscription(business: BusinessSubscription) {
  return Boolean(
    business.stripe_subscription_id &&
      (!business.subscription_status ||
        PLAN_GRANTING_STATUSES.includes(business.subscription_status))
  );
}

/** Quem cancelou pode voltar a subscrever, mesmo com o id antigo guardado. */
export function canStartSubscription(business: BusinessSubscription) {
  return business.plan === "free" && !hasOngoingSubscription(business);
}

/** Planos atribuídos à mão, sem Stripe, não têm renovação para cancelar. */
export function hasActiveRenewal(business: BusinessSubscription) {
  return hasOngoingSubscription(business) && !business.cancel_at_period_end;
}
