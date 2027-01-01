import assert from "node:assert/strict";
import test from "node:test";

import {
  canActivateFromCheckout,
  canDowngradeToFeatured,
  canStartSubscription,
  canUpgradeToPremium,
  endedByFailedPayment,
  getPlanForSubscriptionStatus,
  hasActiveRenewal,
  hasSubscriptionToCancel,
  isCheckoutPaymentAccepted
} from "../lib/stripe/subscription-status";

const cancelled = {
  plan: "free",
  stripe_subscription_id: "sub_antiga",
  subscription_status: "canceled",
  cancel_at_period_end: false
};
const active = {
  plan: "featured",
  stripe_subscription_id: "sub_atual",
  subscription_status: "active",
  cancel_at_period_end: false
};
const assignedByMontra = {
  plan: "premium",
  stripe_subscription_id: null,
  subscription_status: null,
  cancel_at_period_end: false
};

test("quem cancelou o plano pode voltar a subscrever", () => {
  assert.equal(canStartSubscription(cancelled), true);
  assert.equal(
    canStartSubscription({ plan: "free", stripe_subscription_id: null }),
    true
  );
});

test("não é possível ter duas subscrições em simultâneo", () => {
  assert.equal(canStartSubscription(active), false);
  assert.equal(canStartSubscription(assignedByMontra), false);
  // O plano ainda não foi sincronizado, mas a subscrição já existe.
  for (const subscription_status of ["active", "trialing", "past_due", null]) {
    assert.equal(
      canStartSubscription({ ...active, plan: "free", subscription_status }),
      false
    );
  }
});

test("um pagamento antigo não reativa um plano já cancelado", () => {
  assert.equal(canActivateFromCheckout("active"), true);
  assert.equal(canActivateFromCheckout("trialing"), true);
  for (const status of [
    "canceled",
    "unpaid",
    "past_due",
    "incomplete",
    "incomplete_expired",
    "paused"
  ]) {
    assert.equal(canActivateFromCheckout(status), false, status);
  }
});

test("o plano pago só se mantém enquanto a subscrição está em dia", () => {
  for (const status of ["active", "trialing", "past_due"]) {
    assert.equal(getPlanForSubscriptionStatus(status, "premium"), "premium");
  }
  for (const status of [
    "canceled",
    "unpaid",
    "incomplete",
    "incomplete_expired",
    "paused"
  ]) {
    assert.equal(
      getPlanForSubscriptionStatus(status, "featured"),
      "free",
      status
    );
  }
});

test("só uma renovação ativa impede apagar o negócio", () => {
  assert.equal(hasActiveRenewal(active), true);
  assert.equal(
    hasActiveRenewal({ ...active, cancel_at_period_end: true }),
    false
  );
  assert.equal(hasActiveRenewal(cancelled), false);
  assert.equal(hasActiveRenewal(assignedByMontra), false);
});

test("ao apagar, termina no Stripe tudo o que ainda não terminou", () => {
  assert.equal(
    hasSubscriptionToCancel({ ...active, cancel_at_period_end: true }),
    true
  );
  assert.equal(
    hasSubscriptionToCancel({ ...active, subscription_status: "unpaid" }),
    true
  );
  assert.equal(hasSubscriptionToCancel(cancelled), false);
  assert.equal(hasSubscriptionToCancel(assignedByMontra), false);
});

test("um débito direto por confirmar já ativa o plano", () => {
  const session = (status: string, payment_status: string) => ({
    status,
    payment_status
  });
  assert.equal(isCheckoutPaymentAccepted(session("complete", "paid")), true);
  assert.equal(isCheckoutPaymentAccepted(session("complete", "unpaid")), true);
  assert.equal(isCheckoutPaymentAccepted(session("open", "unpaid")), false);
  assert.equal(isCheckoutPaymentAccepted(session("expired", "unpaid")), false);
});

test("distingue o fim por falta de pagamento de um cancelamento", () => {
  const details = (reason: string | null, comment: string | null) => ({
    reason,
    comment
  });
  assert.equal(endedByFailedPayment(details("payment_failed", null)), true);
  assert.equal(
    endedByFailedPayment(
      details("cancellation_requested", "first_payment_failed")
    ),
    true
  );
  assert.equal(
    endedByFailedPayment(details("cancellation_requested", null)),
    false
  );
  assert.equal(endedByFailedPayment(null), false);
});

test("só passa para Destaque um Premium ativo e com os pagamentos em dia", () => {
  const premium = { ...active, plan: "premium" };

  assert.equal(canDowngradeToFeatured(premium), true);
  assert.equal(canDowngradeToFeatured(active), false);
  assert.equal(canDowngradeToFeatured(assignedByMontra), false);
  assert.equal(
    canDowngradeToFeatured({ ...premium, subscription_status: "past_due" }),
    false
  );
  assert.equal(
    canDowngradeToFeatured({ ...premium, cancel_at_period_end: true }),
    false
  );
});

test("só quem paga o Destaque e mantém a renovação muda logo para Premium", () => {
  const featured = {
    plan: "featured",
    stripe_subscription_id: "sub_1",
    subscription_status: "active",
    cancel_at_period_end: false
  };

  assert.equal(canUpgradeToPremium(featured), true);
  assert.equal(
    canUpgradeToPremium({ ...featured, cancel_at_period_end: true }),
    false
  );
  assert.equal(
    canUpgradeToPremium({ ...featured, stripe_subscription_id: null }),
    false
  );
  assert.equal(canUpgradeToPremium({ ...featured, plan: "premium" }), false);
  assert.equal(canUpgradeToPremium({ ...featured, plan: "free" }), false);
});
