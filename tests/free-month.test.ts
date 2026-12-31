import assert from "node:assert/strict";
import test from "node:test";

import { buildFreeMonthEndingEmail } from "../lib/emails/free-month";
import {
  canReceiveFreeMonth,
  formatFreeMonthEnd,
  FREE_MONTH_ENDED,
  getFreeMonthStart,
  isInFreeMonth,
  startFreeMonth
} from "../lib/free-month";
import {
  canStartSubscription,
  hasActiveRenewal,
  hasSubscriptionToCancel
} from "../lib/stripe/subscription-status";

const now = new Date("2027-01-05T15:00:00.000Z");
const neverHadPlan = {
  plan: "free",
  stripe_subscription_id: null,
  subscription_status: null
};
const inFreeMonth = { ...neverHadPlan, ...startFreeMonth(now) };
const ended = {
  ...neverHadPlan,
  subscription_status: FREE_MONTH_ENDED
};

test("o mês grátis dura 30 dias de Destaque", () => {
  assert.equal(inFreeMonth.plan, "featured");
  assert.equal(inFreeMonth.current_period_end, "2027-02-04T15:00:00.000Z");
  assert.deepEqual(getFreeMonthStart(inFreeMonth.current_period_end), now);
  assert.equal(
    formatFreeMonthEnd(inFreeMonth.current_period_end),
    "4 de fevereiro"
  );
});

test("cada negócio só recebe o mês grátis uma vez, e nunca depois de um plano", () => {
  assert.equal(canReceiveFreeMonth(neverHadPlan), true);
  assert.equal(canReceiveFreeMonth(inFreeMonth), false);
  assert.equal(canReceiveFreeMonth(ended), false);
  assert.equal(
    canReceiveFreeMonth({ ...neverHadPlan, plan: "featured" }),
    false
  );
  assert.equal(
    canReceiveFreeMonth({
      plan: "free",
      stripe_subscription_id: "sub_antiga",
      subscription_status: "canceled"
    }),
    false
  );
});

test("o mês grátis não conta como subscrição, mas permite ativar uma", () => {
  assert.equal(isInFreeMonth(inFreeMonth), true);
  assert.equal(hasActiveRenewal(inFreeMonth), false);
  assert.equal(hasSubscriptionToCancel(inFreeMonth), false);
  assert.equal(canStartSubscription(inFreeMonth), true);
  assert.equal(canStartSubscription(ended), true);

  const paid = {
    ...inFreeMonth,
    stripe_subscription_id: "sub_nova",
    subscription_status: "active"
  };
  assert.equal(isInFreeMonth(paid), false);
  assert.equal(canStartSubscription(paid), false);
});

test("o aviso do fim diz que não há cobrança e só mostra números reais", () => {
  const params = {
    businessName: "Café <b>Tê</b>",
    endsAt: inFreeMonth.current_period_end,
    choosePlanUrl: "https://www.montramontijo.pt/area-cliente?escolher_plano=1"
  };
  const email = buildFreeMonthEndingEmail({
    ...params,
    pageViews: 12,
    interactions: 1
  });

  assert.match(email.subject, /termina a 4 de fevereiro/);
  assert.match(email.html, /Café &lt;b&gt;Tê/);
  assert.match(email.html, /12 visualizações e 1 interação/);
  assert.match(email.text, /sem qualquer cobrança/);
  assert.ok(email.html.includes(params.choosePlanUrl));

  const quiet = buildFreeMonthEndingEmail({
    ...params,
    pageViews: 0,
    interactions: 0
  });
  assert.doesNotMatch(quiet.html, /0 visualizações/);
});
