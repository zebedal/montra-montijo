import { FREE_MONTH_ACTIVE } from "@/lib/free-month";

/**
 * Negócios gratuitos que cada conta pode criar. Os textos do site leem este
 * número. Quem já tem mais não perde nenhum: só não pode criar outro gratuito.
 */
export const MAX_FREE_BUSINESSES = 2;

/** Filtro do Supabase: o mês de Destaque oferecido não é um plano pago. */
export const FREE_BUSINESSES_FILTER = `plan.eq.free,subscription_status.eq.${FREE_MONTH_ACTIVE}`;

export function hasReachedFreeLimit({
  freeBusinesses,
  isAdmin
}: {
  freeBusinesses: number;
  isAdmin: boolean;
}) {
  return !isAdmin && freeBusinesses >= MAX_FREE_BUSINESSES;
}

/** Por exemplo: "2 negócios gratuitos". */
export function formatFreeBusinesses(limit = MAX_FREE_BUSINESSES) {
  return limit === 1 ? "1 negócio gratuito" : `${limit} negócios gratuitos`;
}

/** Por exemplo: "Até 2 negócios gratuitos por conta". */
export function formatFreeLimitFeature(limit = MAX_FREE_BUSINESSES) {
  return `${limit === 1 ? "" : "Até "}${formatFreeBusinesses(limit)} por conta`;
}

/** Por exemplo: "Não conta para o limite de 2 gratuitos". */
export function formatPaidLimitFeature(limit = MAX_FREE_BUSINESSES) {
  return `Não conta para o limite de ${limit === 1 ? "1 gratuito" : `${limit} gratuitos`}`;
}

export const FREE_LIMIT_ERROR = `A sua conta já atingiu o limite de ${formatFreeBusinesses()}. Para publicar este, escolha um plano pago.`;
