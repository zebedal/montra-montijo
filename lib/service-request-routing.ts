import type { BusinessPlan } from "@/lib/business-plan";
import { REQUEST_SERVICES } from "@/lib/service-request";

/** Um serviço só aceita pedidos quando tem estes negócios com dono. */
export const MIN_BUSINESSES_TO_OPEN = 1;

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

export type RequestBusinessOption = {
  id: string;
  name: string;
  slug: string;
  locality: string;
  phone: string | null;
  /** Tem dono, por isso pode receber pedidos. */
  canReceive: boolean;
};

export function isServiceOpen(businesses: RequestBusinessOption[]) {
  return (
    businesses.filter(({ canReceive }) => canReceive).length >=
    MIN_BUSINESSES_TO_OPEN
  );
}

/** Os serviços que já têm quem receba pedidos, pela ordem do formulário. */
export function getOpenServices(
  businessesByService: Record<string, RequestBusinessOption[]>
) {
  return REQUEST_SERVICES.filter(({ slug }) =>
    isServiceOpen(businessesByService[slug] ?? [])
  );
}

/**
 * Telefones para quando ninguém responde. Se o pedido já seguiu para todos,
 * mostra esses: vale mais ligar-lhes do que não ter a quem.
 */
export function getOtherContacts(
  businesses: RequestBusinessOption[],
  contactedIds: string[],
  limit = 5
) {
  const withPhone = businesses.filter(({ phone }) => phone);
  const others = withPhone.filter(({ id }) => !contactedIds.includes(id));
  return (others.length > 0 ? others : withPhone).slice(0, limit);
}

/**
 * O pedido segue para todos os que têm dono, em qualquer plano. Na versão de
 * teste também pode seguir para os outros, porque nenhum recebe emails.
 */
export function getRecipientOptions(
  businesses: RequestBusinessOption[],
  includesUnowned = false
) {
  return businesses.filter(({ canReceive }) => canReceive || includesUnowned);
}
