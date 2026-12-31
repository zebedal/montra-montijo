import {
  emailButton,
  emailDetails,
  emailLink,
  emailNote,
  emailPanel,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "./template";
import { quoteRequestTimingLabels, type QuoteRequestTiming } from "../quote-request";
import {
  getRequestService,
  parseRequestContact,
  type ServiceRequestDraft
} from "../service-request";

function getContactLink(contact: string) {
  const parsed = parseRequestContact(contact);
  if (!parsed) return null;

  return parsed.type === "phone"
    ? {
        action: "Ligar",
        value: parsed.value,
        url: `tel:+351${parsed.value.replace(/\D/g, "")}`
      }
    : {
        action: "Escrever",
        value: parsed.value,
        url: `mailto:${encodeURIComponent(parsed.value)}`
      };
}

/** O que cada negócio recebe depois de a Montra aprovar o pedido. */
export function buildServiceRequestEmail(
  request: ServiceRequestDraft,
  businessName: string
) {
  const service = getRequestService(request.service)?.label ?? "Serviço";
  const contact = getContactLink(request.contact);
  const name = escapeHtml(request.name.trim());

  return {
    subject: `Novo pedido de ${service.toLocaleLowerCase("pt-PT")}: ${request.locality}`,
    html: renderEmail({
      title: `${name} procura quem faça este serviço`,
      preheader: `${service} em ${escapeHtml(request.locality)}.`,
      content: [
        emailPanel(
          escapeHtml(request.description.trim()).replaceAll("\n", "<br>")
        ),
        emailDetails([
          ["Serviço", service],
          ["Zona", escapeHtml(request.locality)],
          [
            "Quando",
            quoteRequestTimingLabels[request.timing as QuoteRequestTiming] ?? ""
          ],
          [
            "Contacto",
            contact ? emailLink(escapeHtml(contact.value), contact.url) : ""
          ]
        ]),
        contact ? emailButton(`${contact.action} a ${name}`, contact.url) : "",
        emailParagraph(
          "Se lhe interessar, responda diretamente. Se não, não precisa de fazer nada."
        ),
        emailNote(
          "O pedido pode ter seguido para outros negócios. Não paga nada à Montra por este contacto."
        )
      ].join(""),
      footer: `Recebeu este email porque ${escapeHtml(businessName)} tem página na Montra Montijo.`
    })
  };
}

export type RequestAlternative = { name: string; phone: string };

/** A Montra não sabe quem respondeu, por isso pergunta e dá alternativas. */
export function buildServiceRequestFollowUpEmail(
  request: ServiceRequestDraft,
  alternatives: RequestAlternative[]
) {
  return {
    subject: "Já lhe responderam ao pedido?",
    html: renderEmail({
      title: "Já lhe responderam?",
      preheader: "Se ainda não, pode ligar diretamente.",
      content: [
        emailParagraph(
          "Há dois dias fez este pedido na Montra Montijo:"
        ),
        emailPanel(
          escapeHtml(request.description.trim()).replaceAll("\n", "<br>")
        ),
        alternatives.length > 0
          ? emailParagraph(
              "Se ainda ninguém falou consigo, pode ligar a estes negócios:"
            ) +
            emailDetails(
              alternatives.map(({ name, phone }) => [
                escapeHtml(phone),
                emailLink(
                  escapeHtml(name),
                  `tel:${phone.replace(/[^\d+]/g, "")}`
                )
              ])
            )
          : emailParagraph(
              "Se ainda ninguém falou consigo, lamentamos. Ainda temos poucos negócios deste serviço na Montra."
            ),
        emailNote("Se já está resolvido, não precisa de fazer nada.")
      ].join("")
    })
  };
}
