import type { BusinessPlan } from "@/lib/business-plan";

/** Para ninguém receber dezenas de chamadas. */
export const MAX_REQUEST_RECIPIENTS = 4;

/** Um serviço só aceita pedidos quando tem estes negócios com dono. */
export const MIN_BUSINESSES_TO_OPEN = 3;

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
  /** Vazio nos negócios inventados da versão de teste. */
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

/**
 * Quem pode receber, com os da mesma zona primeiro. O plano não conta. A ordem
 * de entrada deve pôr à frente quem recebeu menos pedidos.
 */
export function getRecipientOptions(
  businesses: RequestBusinessOption[],
  locality: string
) {
  return businesses
    .filter(({ canReceive }) => canReceive)
    .sort(
      (a, b) =>
        Number(b.locality === locality) - Number(a.locality === locality)
    );
}

/** Mantém a escolha da pessoa; sem escolha, propõe os primeiros. */
export function resolveRecipientIds(
  options: RequestBusinessOption[],
  chosen: string[] | null
) {
  const ids = options.map(({ id }) => id);
  return (chosen ? ids.filter((id) => chosen.includes(id)) : ids).slice(
    0,
    MAX_REQUEST_RECIPIENTS
  );
}

/** Negócios inventados, para experimentar serviços que ainda não abriram. */
export const EXAMPLE_REQUEST_BUSINESSES: RequestBusinessOption[] = [
  "A",
  "B",
  "C",
  "D",
  "E"
].map((letter, index) => ({
  id: `exemplo-${letter}`,
  name: `Negócio de exemplo ${letter}`,
  slug: "",
  locality: index % 2 === 0 ? "Montijo" : "Sarilhos Grandes",
  phone: null,
  canReceive: true
}));
