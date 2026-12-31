import { isPaidBusinessPlan, type BusinessPlan } from "./business-plan";

/** Com menos visitas do que isto, sugerir um plano pago seria prematuro. */
const MIN_PAGE_VIEWS_TO_SUGGEST_PLAN = 5;

/**
 * O relatório só sugere o Plano Destaque a uma página gratuita que já mostrou
 * resultados: visitas suficientes ou, pelo menos, um contacto.
 */
export function shouldSuggestFeaturedPlan({
  plan,
  pageViews,
  interactions
}: {
  plan: BusinessPlan;
  pageViews: number;
  interactions: number;
}) {
  return (
    !isPaidBusinessPlan(plan) &&
    (pageViews >= MIN_PAGE_VIEWS_TO_SUGGEST_PLAN || interactions > 0)
  );
}

/** Abre a área de cliente já na escolha do plano deste negócio. */
export function getChoosePlanPath(businessId: string) {
  return `/area-cliente?escolher_plano=${encodeURIComponent(businessId)}`;
}

function countLabel(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** Por exemplo: "9 visualizações e 1 interação". */
export function describeActivity(pageViews: number, interactions: number) {
  const parts = [
    pageViews > 0 && countLabel(pageViews, "visualização", "visualizações"),
    interactions > 0 && countLabel(interactions, "interação", "interações")
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(" e ") : "0 visualizações";
}
