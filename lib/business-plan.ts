export const BUSINESS_PLANS = ["free", "featured", "premium"] as const;

export type BusinessPlan = (typeof BUSINESS_PLANS)[number];
export type PaidBusinessPlan = Exclude<BusinessPlan, "free">;

export function isPaidBusinessPlan(plan: string): plan is PaidBusinessPlan {
  return plan === "featured" || plan === "premium";
}

export function parsePaidBusinessPlan(
  plan: string | null | undefined
): PaidBusinessPlan | null {
  return plan && isPaidBusinessPlan(plan) ? plan : null;
}

export function getBusinessPlanStepUrl(
  draftId: string,
  plan: PaidBusinessPlan | null
) {
  const params = new URLSearchParams({ draft: draftId });

  if (plan) {
    params.set("plan", plan);
  }

  return `/criar-negocio/plano?${params.toString()}`;
}

export function shouldStartAutomaticCheckout({
  draftId,
  plan,
  alreadyAttempted
}: {
  draftId: string | null;
  plan: PaidBusinessPlan | null;
  alreadyAttempted: boolean;
}) {
  return Boolean(draftId && plan && !alreadyAttempted);
}

export function getCampaignPrimaryCta({
  hasPremiumBusiness,
  hasBusiness
}: {
  hasPremiumBusiness: boolean;
  hasBusiness: boolean;
}) {
  if (hasPremiumBusiness) {
    return {
      href: "/area-cliente/campanhas",
      label: "Gerir as minhas campanhas"
    } as const;
  }

  // Quem já tem um negócio escolhe-o e muda de plano no ecrã das campanhas.
  if (hasBusiness) {
    return {
      href: "/area-cliente/campanhas#ativar-premium",
      label: "Ativar o Plano Premium"
    } as const;
  }

  return {
    href: "/criar-negocio?plan=premium",
    label: "Criar página com Premium"
  } as const;
}

export function hasCampaignAccess(plan: string) {
  return plan === "premium";
}

export function getBusinessPlanLabel(plan: BusinessPlan) {
  if (plan === "premium") return "Premium";
  if (plan === "featured") return "Destaque";
  return "Gratuito";
}

/**
 * Promessa a quem tem plano pago, igual em todas as montras. Uma por negócio,
 * no primeiro mês pago: ver «Publicação incluída nos planos pagos» em
 * `docs/redes-sociais.md`.
 */
export const SOCIAL_POST_FEATURE =
  "Uma publicação nas redes da Montra, com uma fotografia da sua página";

/** Com poucos negócios na categoria, aparecer primeiro não faz diferença. */
const MIN_CATEGORY_BUSINESSES_TO_COMPARE = 3;

/**
 * Argumento a favor do Destaque com o número real de negócios já visíveis na
 * categoria. Devolve null quando o número não ajuda a decidir.
 */
export function getCategoryComparison(
  categoryName: string | null | undefined,
  visibleBusinesses: number
) {
  if (!categoryName || visibleBusinesses < MIN_CATEGORY_BUSINESSES_TO_COMPARE) {
    return null;
  }

  return `Já há ${visibleBusinesses} negócios em ${categoryName}. Com o Destaque, o seu aparece antes dos gratuitos.`;
}
