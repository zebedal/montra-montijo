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
import {
  quoteRequestTimingLabels,
  type QuoteRequestTiming
} from "../quote-request";
import {
  getRequestService,
  requestCallTimeLabels,
  type RequestCallTime,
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
          request.contactMode === "choose"
            ? "A Montra lê o pedido e envia-o aos negócios que fazem este serviço, sem o seu telefone. Avisamos quando houver interessados."
            : "A Montra lê o pedido e envia-o aos negócios que fazem este serviço. Pode ver quantos já o viram e quem vai falar consigo."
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
          ],
          [
            "Ligar",
            requestCallTimeLabels[request.callTime as RequestCallTime] ?? ""
          ],
          ...(request.photo
            ? [["Fotografia", "Está no pedido"] as [string, string]]
            : [])
        ]),
        emailButton("Abrir o pedido", requestUrl),
        emailParagraph(
          request.contactMode === "choose"
            ? "O cliente quer ver primeiro quem tem interesse e depois escolhe com quem fala. Se não lhe interessar, não precisa de fazer nada."
            : "O telefone está no pedido. Se não lhe interessar, não precisa de fazer nada."
        ),
        emailNote(
          "O pedido pode ter seguido para outros negócios. Não paga nada à Montra por este contacto."
        )
      ].join(""),
      footer: `Recebeu este email porque ${escapeHtml(businessName)} tem página na Montra Montijo.`
    })
  };
}

/** No modo "choose", sai quando aparece o primeiro interessado. */
export function buildServiceRequestInterestEmail(
  request: ServiceRequestDraft,
  businessName: string,
  message: string,
  trackingUrl: string
) {
  return {
    subject: `${businessName} tem interesse no seu pedido`,
    html: renderEmail({
      title: `${escapeHtml(businessName)} tem interesse`,
      preheader: "Escolha se lhe quer mostrar o seu telefone.",
      content: [
        emailParagraph("Sobre o seu pedido:"),
        describeRequest(request),
        message.trim()
          ? emailParagraph(
              `O negócio escreveu: “${escapeHtml(message.trim())}”`
            )
          : "",
        emailButton("Ver quem tem interesse", trackingUrl),
        emailNote(
          "O seu telefone continua escondido até escolher. Podem aparecer mais interessados na página do pedido."
        )
      ].join("")
    })
  };
}

/** No modo "choose", avisa o negócio que a pessoa escolheu. */
export function buildServiceRequestChosenEmail(
  request: ServiceRequestDraft,
  businessName: string,
  requestUrl: string
) {
  const firstName = escapeHtml(request.name.trim().split(/\s+/)[0]);

  return {
    subject: "O cliente escolheu o seu negócio",
    html: renderEmail({
      title: `${firstName} quer falar consigo`,
      preheader: "O telefone já está no pedido.",
      content: [
        describeRequest(request),
        emailDetails([
          [
            "Ligar",
            requestCallTimeLabels[request.callTime as RequestCallTime] ?? ""
          ]
        ]),
        emailButton("Ver o telefone", requestUrl),
        emailNote("O cliente pode ter escolhido mais do que um negócio.")
      ].join(""),
      footer: `Recebeu este email porque ${escapeHtml(businessName)} tem página na Montra Montijo.`
    })
  };
}

export type RequestAlternative = { name: string; phone: string };

/**
 * Sai 24 horas depois de o pedido seguir, se a pessoa deixou email e nenhum
 * negócio respondeu "Vou contactar" ou "Tenho interesse".
 */
export function buildServiceRequestFollowUpEmail(
  request: ServiceRequestDraft,
  alternatives: RequestAlternative[],
  trackingUrl: string
) {
  return {
    subject: "Ainda sem resposta ao seu pedido",
    html: renderEmail({
      title: "Ainda ninguém respondeu",
      preheader: "Tem aqui outros contactos do mesmo serviço.",
      content: [
        emailParagraph(
          "Passaram 24 horas e nenhum negócio respondeu na Montra a este pedido:"
        ),
        describeRequest(request),
        emailButton("Ver o pedido", trackingUrl),
        alternatives.length > 0
          ? emailParagraph("Pode ligar diretamente a estes negócios:") +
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
              "Lamentamos. Ainda não temos outros negócios deste serviço na Montra."
            ),
        emailNote(
          "Se já está resolvido, feche o pedido, para os negócios deixarem de ver o seu contacto."
        )
      ].join("")
    })
  };
}
