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
import { TERRA } from "../terra";
import { formatDetails, getRequestTitle } from "../service-request-details";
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
  const title = getRequestTitle(request);
  const details = formatDetails(request.details);
  return emailPanel(
    [title, details !== title && details]
      .filter(Boolean)
      .map((text) => escapeHtml(String(text)).replaceAll("\n", "<br>"))
      .join("<br>")
  );
}

/**
 * Para quem pediu. Qualquer pessoa pode escrever o email de outra no
 * formulário: sem o texto livre, ninguém o usa para enviar mensagens alheias
 * em nome da Montra.
 */
function describeOwnRequest(request: ServiceRequestDraft) {
  return emailPanel(
    [
      `<strong>${getServiceLabel(request.service)}</strong>`,
      escapeHtml(formatDetails(request.details)),
      escapeHtml(request.locality)
    ]
      .filter(Boolean)
      .join("<br>")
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
        describeOwnRequest(request),
        emailParagraph(
          [
            "O pedido já seguiu para quem faz este serviço.",
            request.contactMode === "choose"
              ? "O seu telefone fica escondido. Avisamos quando houver interessados."
              : "Pode ver quantos já o viram e quem vai falar consigo."
          ].join(" ")
        ),
        emailButton("Acompanhar o pedido", trackingUrl),
        emailNote(
          "O link é só seu: quem o tiver pode ver e fechar o pedido. Se não fez este pedido, pode ignorar este email."
        )
      ].join("")
    })
  };
}

/**
 * O que cada negócio recebe quando o pedido segue. Não leva o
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
      footer: `Recebeu este email porque ${escapeHtml(businessName)} tem página na ${TERRA.siteName}.`
    })
  };
}

/** Sai com a primeira resposta. As seguintes aparecem na página do pedido. */
export function buildServiceRequestReplyEmail(
  request: ServiceRequestDraft,
  businessName: string,
  message: string,
  trackingUrl: string
) {
  const isChoosing = request.contactMode === "choose";
  const outcome = isChoosing ? "tem interesse" : "vai falar consigo";

  return {
    subject: isChoosing
      ? `${businessName} tem interesse no seu pedido`
      : `${businessName} vai falar consigo`,
    html: renderEmail({
      title: `${escapeHtml(businessName)} ${outcome}`,
      preheader: isChoosing
        ? "Escolha se lhe quer mostrar o seu telefone."
        : "Esteja atento ao telefone.",
      content: [
        emailParagraph("Sobre o seu pedido:"),
        describeOwnRequest(request),
        message.trim()
          ? emailParagraph(
              `O negócio escreveu: “${escapeHtml(message.trim())}”`
            )
          : "",
        emailButton(
          isChoosing ? "Ver quem tem interesse" : "Ver o pedido",
          trackingUrl
        ),
        emailNote(
          isChoosing
            ? "O seu telefone continua escondido até escolher. Podem aparecer mais interessados na página do pedido."
            : "A chamada pode vir de um número que não conhece. Podem aparecer mais respostas na página do pedido."
        )
      ].join("")
    })
  };
}

/** Sai dois dias depois do envio, se a pessoa ainda não fechou o pedido. */
export function buildServiceRequestResolvedEmail(
  request: ServiceRequestDraft,
  trackingUrl: string
) {
  return {
    subject: "Já resolveu o seu pedido?",
    html: renderEmail({
      title: "Já resolveu o seu pedido?",
      preheader: "Se sim, feche-o para os negócios deixarem de o ver.",
      content: [
        describeOwnRequest(request),
        emailParagraph(
          "Se já está resolvido, abra o pedido e carregue em “Já resolvi”. Os negócios deixam de ver o seu contacto."
        ),
        emailButton("Abrir o pedido", trackingUrl),
        emailNote("Se ainda não está, não precisa de fazer nada.")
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
      footer: `Recebeu este email porque ${escapeHtml(businessName)} tem página na ${TERRA.siteName}.`
    })
  };
}

export type RequestAlternative = { name: string; phone: string };

/**
 * Sai entre 24 e 39 horas depois de o pedido seguir, se a pessoa deixou email e nenhum
 * negócio respondeu "Vou contactar" ou "Tenho interesse".
 */
export function buildServiceRequestFollowUpEmail(
  request: ServiceRequestDraft,
  alternatives: RequestAlternative[],
  trackingUrl: string
) {
  return {
    subject: "Outros contactos para o seu pedido",
    html: renderEmail({
      title: "Ainda ninguém se mostrou disponível",
      preheader: "Tem aqui telefones de negócios do mesmo serviço.",
      content: [
        emailParagraph(
          "Já passaram 24 horas desde que fez este pedido:"
        ),
        describeOwnRequest(request),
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
