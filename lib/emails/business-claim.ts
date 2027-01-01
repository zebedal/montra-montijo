import { MONTRA_EMAIL } from "../montra-email";
import {
  emailButton,
  emailNote,
  emailPanel,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "./template";
import { TERRA } from "@/lib/terra";

type ClaimEmailParams = {
  businessName: string;
  claimsUrl: string;
};

export function buildClaimReceivedEmail({
  businessName,
  claimsUrl
}: ClaimEmailParams) {
  const safeBusinessName = escapeHtml(businessName);
  const nextStep =
    "Vamos confirmar a sua ligação ao negócio e avisamos por email assim que houver uma decisão. Se precisarmos de mais informação, entramos em contacto consigo.";
  const notYou = `Se não fez este pedido, avise-nos em ${MONTRA_EMAIL}.`;

  return {
    subject: `Recebemos o seu pedido para gerir ${businessName}`,
    html: renderEmail({
      title: "Recebemos o seu pedido",
      preheader: `O pedido para gerir ${safeBusinessName} está em análise.`,
      content: [
        emailParagraph(
          `O seu pedido para gerir a ficha de <strong>${safeBusinessName}</strong> na ${TERRA.siteName} está em análise.`
        ),
        emailParagraph(nextStep),
        emailButton("Acompanhar o pedido", claimsUrl),
        emailNote(notYou)
      ].join("")
    }),
    text: `Recebemos o seu pedido

O seu pedido para gerir a ficha de ${businessName} na ${TERRA.siteName} está em análise.

${nextStep}

Acompanhar o pedido:
${claimsUrl}

${notYou}`
  };
}

export function buildClaimRejectedEmail({
  businessName,
  claimsUrl,
  reason
}: ClaimEmailParams & { reason: string }) {
  const safeBusinessName = escapeHtml(businessName);
  const safeReason = escapeHtml(reason).replaceAll("\n", "<br>");
  const nextStep =
    "Se é responsável por este negócio e acha que houve um engano, responda a este email e diga-nos como podemos confirmar a sua ligação ao negócio.";

  return {
    subject: `O seu pedido para gerir ${businessName} não foi aprovado`,
    html: renderEmail({
      title: "O seu pedido não foi aprovado",
      preheader: `Veja o motivo da decisão sobre ${safeBusinessName}.`,
      content: [
        emailParagraph(
          `Analisámos o seu pedido para gerir a ficha de <strong>${safeBusinessName}</strong> na ${TERRA.siteName} e não o pudemos aprovar.`
        ),
        emailPanel(`<strong>Motivo</strong><br>${safeReason}`),
        emailParagraph(nextStep),
        emailButton("Ver os meus pedidos", claimsUrl)
      ].join("")
    }),
    text: `O seu pedido não foi aprovado

Analisámos o seu pedido para gerir a ficha de ${businessName} na ${TERRA.siteName} e não o pudemos aprovar.

Motivo:
${reason}

${nextStep}

Ver os meus pedidos:
${claimsUrl}`
  };
}
