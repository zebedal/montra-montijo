import {
  isHealthRequest,
  type ServiceRequestDraft
} from "@/lib/service-request";
import { normalizeText } from "@/lib/utils";

const LINK =
  /https?:|www\.|\b[a-z0-9-]+\.(com|pt|net|org|eu|info|shop|site|online|io|me)\b/i;
const PHONE = /(?:\+|00)?(?:\d[\s.-]?){9,}/;
const EMAIL = /\S+@\S+\.\S+/;
const PROMOTION =
  /\b(cripto|bitcoin|casino|apostas|emprestimos?|ganh(e|ar) dinheiro|rendimento extra|investimentos?|promoc(ao|oes)|desconto de|somos uma empresa|os nossos servicos|oferecemos|prestamos servicos|fazemos todo o tipo)\b/;

/**
 * Motivos para um pedido esperar pela Montra. Sem nenhum, segue logo para os
 * negócios. Na dúvida, retém: um pedido retido ainda pode ser aprovado.
 */
export function getReviewReasons(
  request: Pick<ServiceRequestDraft, "description" | "name">
) {
  const text = `${request.name}\n${request.description}`;
  return [
    LINK.test(text) && "Tem um link",
    EMAIL.test(text) && "Tem um email no texto",
    PHONE.test(text) && "Tem um telefone no texto",
    PROMOTION.test(normalizeText(text)) && "Parece publicidade",
    isHealthRequest(request.description) && "Pode ter dados de saúde"
  ].filter((reason): reason is string => Boolean(reason));
}
