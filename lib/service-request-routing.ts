import type { BusinessPlan } from "@/lib/business-plan";

/**
 * Horas de espera até cada plano receber um pedido aprovado. No lançamento,
 * todos recebem ao mesmo tempo. Para dar prioridade a quem paga, basta mudar
 * aqui e atualizar os textos da página de planos.
 */
export const REQUEST_DELAY_HOURS: Record<BusinessPlan, number> = {
  premium: 0,
  featured: 0,
  free: 0
};

type RequestBusiness = {
  user_id: string | null;
  plan: BusinessPlan;
  is_visible: boolean;
};

/** Só recebem pedidos os negócios visíveis que já têm dono. */
export function getRequestRecipients<Business extends RequestBusiness>(
  businesses: Business[],
  adminUserId: string | undefined,
  delays = REQUEST_DELAY_HOURS
) {
  return businesses
    .filter(
      (business) =>
        business.is_visible &&
        Boolean(business.user_id) &&
        business.user_id !== adminUserId
    )
    .map((business) => ({ business, delayHours: delays[business.plan] }))
    .sort((a, b) => a.delayHours - b.delayHours);
}
