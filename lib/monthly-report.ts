import { isPaidBusinessPlan, type BusinessPlan } from "./business-plan";

/** Com menos visitas do que isto, e sem contactos, ainda não há o que contar. */
const MIN_PAGE_VIEWS = 5;

/** Um relatório com uma ou duas visitas desanima mais do que ajuda. */
export function hasActivityToReport(pageViews: number, interactions: number) {
  return pageViews >= MIN_PAGE_VIEWS || interactions > 0;
}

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
    !isPaidBusinessPlan(plan) && hasActivityToReport(pageViews, interactions)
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

export type MonthlyReportSuggestion = {
  title: string;
  description: string;
  ctaLabel: string;
};

type ReportedPage = {
  hasContact: boolean;
  hasHours: boolean;
  hasLogo: boolean;
  images: number;
  descriptionLength: number;
  pageViews: number;
  interactions: number;
  directionsClicks: number;
};

/**
 * Uma só melhoria por relatório, a que mais falta faz a quem visita a página.
 * Diz o que falta nesta página em concreto; sem nada a apontar, devolve `null`.
 */
export function getMonthlyReportSuggestion(
  page: ReportedPage
): MonthlyReportSuggestion | null {
  if (!page.hasContact) {
    return {
      title: "A sua página ainda não tem contactos",
      description:
        "Quem a visita não tem como falar consigo. Basta um telefone ou um email.",
      ctaLabel: "Adicionar contactos"
    };
  }
  if (!page.hasHours) {
    return {
      title: "A sua página ainda não tem horário",
      description: "Com o horário, quem a visita sabe quando pode passar ou ligar.",
      ctaLabel: "Adicionar horário"
    };
  }
  if (page.images === 0) {
    return {
      title: "A sua página ainda não tem fotografias",
      description:
        "Uma fotografia do espaço ou do seu trabalho já ajuda. Pode tirá-la com o telemóvel.",
      ctaLabel: "Adicionar fotografias"
    };
  }
  if (page.images === 1 && page.directionsClicks > 0) {
    return {
      title: "Mostre a entrada do seu negócio",
      description: `A morada foi consultada ${countLabel(page.directionsClicks, "vez", "vezes")} neste período e a página só tem uma fotografia. Uma da fachada ajuda a dar com o sítio.`,
      ctaLabel: "Adicionar fotografia"
    };
  }
  if (page.descriptionLength < 80) {
    return {
      title:
        page.descriptionLength === 0
          ? "A sua página ainda não tem descrição"
          : "A descrição da sua página é muito curta",
      description:
        "Diga em duas ou três frases o que vende ou que serviços faz. Ajuda também quem usa a pesquisa.",
      ctaLabel: "Completar descrição"
    };
  }
  if (!page.hasLogo) {
    return {
      title: "A sua página ainda não tem logótipo",
      description: "Com o logótipo, o seu negócio reconhece-se melhor nas listas.",
      ctaLabel: "Adicionar logótipo"
    };
  }
  if (page.pageViews >= MIN_PAGE_VIEWS && page.interactions === 0) {
    return {
      title: "Confirme se os seus contactos estão certos",
      description: `A página teve ${countLabel(page.pageViews, "visualização", "visualizações")}, mas ninguém carregou nos contactos.`,
      ctaLabel: "Rever contactos"
    };
  }
  return null;
}
