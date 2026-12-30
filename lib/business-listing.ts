import type { BusinessPlan } from "@/lib/business-plan";

const PLAN_PRIORITY: Record<BusinessPlan, number> = {
  premium: 0,
  featured: 1,
  free: 2
};

/** Ordem prometida nos planos: Premium, Destaque e só depois Gratuito. */
export function compareByPlan(
  a: { plan: BusinessPlan },
  b: { plan: BusinessPlan }
) {
  return PLAN_PRIORITY[a.plan] - PLAN_PRIORITY[b.plan];
}

export function compareByPlanAndName(
  a: { plan: BusinessPlan; name: string },
  b: { plan: BusinessPlan; name: string }
) {
  return compareByPlan(a, b) || a.name.localeCompare(b.name, "pt-PT");
}

/** Na pesquisa, o plano só desempata resultados com a mesma relevância. */
export function compareSearchResults(
  a: { plan: BusinessPlan; name: string; relevance: number },
  b: { plan: BusinessPlan; name: string; relevance: number }
) {
  return b.relevance - a.relevance || compareByPlanAndName(a, b);
}

/**
 * As listagens mostram primeiro todos os planos pagos e depois os gratuitos.
 * Indica que parte de cada grupo pertence à página pedida.
 */
export function splitListingPage({
  page,
  limit,
  paidCount
}: {
  page: number;
  limit: number;
  paidCount: number;
}) {
  const from = (page - 1) * limit;
  const paidStart = Math.min(from, paidCount);
  const paidEnd = Math.min(from + limit, paidCount);

  return {
    paidStart,
    paidEnd,
    freeFrom: Math.max(from - paidCount, 0),
    freeLimit: limit - (paidEnd - paidStart)
  };
}
