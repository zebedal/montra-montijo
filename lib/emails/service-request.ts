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
  OTHER_REQUEST_SERVICE,
  type ServiceRequestDraft
} from "../service-request";

function getServiceLabel(slug: string) {
  return slug === OTHER_REQUEST_SERVICE.slug
    ? "Serviço"
    : (getRequestService(slug)?.label ?? "Serviço");
}

function describeRequest(request: ServiceRequestDraft) {
  return emailPanel(
    escapeHtml(request.description.trim()).replaceAll("\n", "<br>")
  );
}

/** Só segue quando a pessoa deixou email. */
export function buildServiceRequestConfirmationEmail(
  request: ServiceRequestDraft,
  trackingUrl: string
) {
  return {
    subject: "Recebemos o seu pedido",
    html: renderEmail({
      title: "Já temos o seu pedido",
      preheader: "Guarde este email para acompanhar o pedido.",
      content: [
        describeRequest(request),
        emailParagraph(
          "A Montra lê o pedido e passa-o a negócios do concelho que fazem este serviço. Pode ver quantos já o viram e quem vai falar consigo."
        ),
        emailButton("Acompanhar o pedido", trackingUrl),
        emailNote(
          "O link é só seu: quem o tiver pode ver e fechar o pedido. Quando estiver resolvido, feche-o aí."
        )
      ].join("")
    })
  };
}

/**
 * O que cada negócio recebe depois de a Montra aprovar o pedido. Não leva o
 * telefone: o negócio abre o pedido na Montra e é aí que conta como visto.
 */
export function buildServiceRequestEmail(
  request: ServiceRequestDraft,
  businessName: string,
  requestUrl: string
) {
  const service = getServiceLabel(request.service);
  const firstName = escapeHtml(request.name.trim().split(/\s+/)[0]);

  return {
    subject: `Novo pedido de ${service.toLocaleLowerCase("pt-PT")}: ${request.locality}`,
    html: renderEmail({
      title: `${firstName} procura quem faça este serviço`,
      preheader: `${service} em ${escapeHtml(request.locality)}.`,
      content: [
        describeRequest(request),
        emailDetails([
          ["Serviço", service],
          ["Zona", escapeHtml(request.locality)],
          [
            "Quando",
            quoteRequestTimingLabels[request.timing as QuoteRequestTiming] ?? ""
          ]
        ]),
        emailButton("Abrir o pedido", requestUrl),
        emailParagraph(
          "O telefone está no pedido. Se não lhe interessar, não precisa de fazer nada."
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

/** Só segue quando a pessoa deixou email e ainda não fechou o pedido. */
export function buildServiceRequestFollowUpEmail(
  request: ServiceRequestDraft,
  alternatives: RequestAlternative[],
  trackingUrl: string
) {
  return {
    subject: "Já lhe responderam ao pedido?",
    html: renderEmail({
      title: "Já lhe responderam?",
      preheader: "Veja quem viu o pedido ou feche-o se já está resolvido.",
      content: [
        emailParagraph("Há dois dias fez este pedido na Montra Montijo:"),
        describeRequest(request),
        emailButton("Ver quem respondeu", trackingUrl),
        alternatives.length > 0
          ? emailParagraph(
              "Se ainda ninguém falou consigo, também pode ligar a estes negócios:"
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
        emailNote(
          "Se já está resolvido, feche o pedido, para os negócios deixarem de ver o seu contacto."
        )
      ].join("")
    })
  };
}
