/**
 * Oferta de 30 dias de Destaque a quem reclama uma ficha criada pela Montra.
 * Não há subscrição no Stripe: o mês fica marcado em `subscription_status`, com
 * o fim em `current_period_end`. O valor nunca volta a nulo, por isso cada
 * negócio só o recebe uma vez.
 */
export const FREE_MONTH_ACTIVE = "free_month";
export const FREE_MONTH_ENDED = "free_month_ended";

const FREE_MONTH_DAYS = 30;
const REMINDER_DAYS = 4;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

type FreeMonthBusiness = {
  plan: string;
  stripe_subscription_id?: string | null;
  subscription_status?: string | null;
};

/** Quem já teve um plano, pago ou oferecido, não recebe o mês grátis. */
export function canReceiveFreeMonth(business: FreeMonthBusiness) {
  return (
    business.plan === "free" &&
    !business.stripe_subscription_id &&
    !business.subscription_status
  );
}

export function isInFreeMonth(business: FreeMonthBusiness) {
  return (
    business.plan === "featured" &&
    !business.stripe_subscription_id &&
    business.subscription_status === FREE_MONTH_ACTIVE
  );
}

export function startFreeMonth(now = new Date()) {
  return {
    plan: "featured",
    subscription_status: FREE_MONTH_ACTIVE,
    cancel_at_period_end: false,
    current_period_end: new Date(
      now.getTime() + FREE_MONTH_DAYS * DAY_IN_MS
    ).toISOString()
  } as const;
}

export function getFreeMonthStart(endsAt: string) {
  return new Date(new Date(endsAt).getTime() - FREE_MONTH_DAYS * DAY_IN_MS);
}

/** O aviso sai na primeira tarefa diária a menos de quatro dias do fim. */
export function getFreeMonthReminderLimit(now = new Date()) {
  return new Date(now.getTime() + REMINDER_DAYS * DAY_IN_MS);
}

/** Por exemplo: "3 de fevereiro". */
export function formatFreeMonthEnd(endsAt: string) {
  return new Intl.DateTimeFormat("pt-PT", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Lisbon"
  }).format(new Date(endsAt));
}
