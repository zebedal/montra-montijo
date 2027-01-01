import type { ServiceRequestDraft } from "@/lib/service-request";
import { normalizeText } from "@/lib/utils";

const LINK =
  /https?:|www\.|\b[a-z0-9-]+\.(com|pt|net|org|eu|info|shop|site|online|io|me)\b/i;
const PHONE = /(?:\+|00)?(?:\d[\s.-]?){9,}/;
const EMAIL = /\S+@\S+\.\S+/;
// Só expressões que ninguém usa para pedir um serviço: não há quem desbloqueie
// um pedido legítimo.
const PROMOTION =
  /\b(cripto|bitcoin|casino|ganh(e|ar) dinheiro|rendimento extra|os nossos servicos|prestamos servicos|fazemos todo o tipo)\b/;
const HEALTH_WORDS =
  /^(medic[oa]s?|fisioterap|podolog|dentista|psicolog|endocrin|dermatolog|enfermeir|nutricion|ginecolog|pediatr|ortoped|cardiolog|oftalmolog)/;

/** Pedidos de saúde não devem passar por aqui: o texto teria dados de saúde. */
export function isHealthRequest(text: string) {
  return normalizeText(text)
    .split(/[^a-z0-9]+/)
    .some((word) => HEALTH_WORDS.test(word));
}

export function hasLink(text: string) {
  return LINK.test(text);
}

/**
 * Ninguém lê os pedidos antes de seguirem. O que não pode seguir é explicado
 * logo a quem escreve, para o corrigir. No lançamento, a rota que recebe o
 * pedido tem de repetir esta verificação.
 */
export function getTextErrors({
  description,
  name
}: Pick<ServiceRequestDraft, "description" | "name">): Partial<
  Record<"description" | "name", string>
> {
  const errors: ReturnType<typeof getTextErrors> = {};

  if (EMAIL.test(description)) {
    errors.description = "Retire o email do texto. Pedimos o contacto no fim.";
  } else if (hasLink(description)) {
    errors.description = "Retire o link do texto. Escreva só o que precisa.";
  } else if (PHONE.test(description)) {
    errors.description =
      "Retire o telefone do texto. Pedimos o contacto no fim.";
  } else if (PROMOTION.test(normalizeText(description))) {
    errors.description =
      "Isto parece um anúncio. Escreva só o serviço de que precisa.";
  } else if (isHealthRequest(description)) {
    errors.description = "Não aceitamos pedidos de saúde aqui.";
  }

  if (EMAIL.test(name) || hasLink(name) || PHONE.test(name)) {
    errors.name = "Escreva só o seu nome.";
  }
  return errors;
}
