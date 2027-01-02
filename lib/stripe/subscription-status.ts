import type { BusinessPlan, PaidBusinessPlan } from "@/lib/business-plan";
import { isInFreeMonth } from "@/lib/free-month";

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

/**
 * No débito direto, o checkout termina com o pagamento ainda por confirmar pelo
 * banco. O plano fica logo ativo e termina se o débito for recusado.
 */
export function isCheckoutPaymentAccepted(session: {
  status: string | null;
  payment_status: string;
}) {
  return session.status === "complete" || session.payment_status === "paid";
}

/** Marca, no Stripe, uma subscrição terminada porque o primeiro débito falhou. */
export const FIRST_PAYMENT_FAILED = "first_payment_failed";

export function endedByFailedPayment(
  details: { reason: string | null; comment: string | null } | null
) {
  return (
    details?.reason === "payment_failed" ||
    details?.comment === FIRST_PAYMENT_FAILED
  );
}

export function hasSubscriptionToCancel(business: BusinessSubscription) {
  return Boolean(
    business.stripe_subscription_id &&
      !ENDED_STATUSES.includes(business.subscription_status ?? "")
  );
}

/** O Stripe ainda cobra este negócio, ou volta a tentar. */
export function hasOngoingSubscription(business: BusinessSubscription) {
  return Boolean(
    business.stripe_subscription_id &&
      (!business.subscription_status ||
        PLAN_GRANTING_STATUSES.includes(business.subscription_status))
  );
}

/**
 * Quem cancelou pode voltar a subscrever, mesmo com o id antigo guardado. Quem
 * está no mês grátis pode passar a pagar antes do fim.
 */
export function canStartSubscription(business: BusinessSubscription) {
  return (
    (business.plan === "free" || isInFreeMonth(business)) &&
    !hasOngoingSubscription(business)
  );
}

/** Quem paga o Destaque muda para Premium na própria subscrição, sem novo checkout. */
export function canUpgradeToPremium(business: BusinessSubscription) {
  return (
    business.plan === "featured" &&
    Boolean(business.stripe_subscription_id) &&
    !business.cancel_at_period_end
  );
}

/** Com um pagamento em falta, a troca daria crédito por dias que não foram pagos. */
export function canDowngradeToFeatured(business: BusinessSubscription) {
  return (
    business.plan === "premium" &&
    Boolean(business.stripe_subscription_id) &&
    business.subscription_status === "active" &&
    !business.cancel_at_period_end
  );
}

/** Planos atribuídos à mão, sem Stripe, não têm renovação para cancelar. */
export function hasActiveRenewal(business: BusinessSubscription) {
  return hasOngoingSubscription(business) && !business.cancel_at_period_end;
}
