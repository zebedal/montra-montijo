import {
  emailButton,
  emailNote,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "./template";
import { TERRA } from "@/lib/terra";

type Params = {
  businessName: string;
  businessUrl: string;
};

/**
 * Qualquer pessoa pode escrever o email de outra no formulário. Por isso a
 * confirmação não repete o nome nem a descrição: serviriam para enviar texto
 * alheio em nome da Montra.
 */
export function buildQuoteRequestConfirmationEmail({
  businessName,
  businessUrl
}: Params) {
  const safeBusinessName = escapeHtml(businessName);
  const nextStep =
    "A resposta é dada diretamente pelo negócio, através dos contactos que indicou. O pedido não o compromete a contratar.";
  const notYou =
    "Se não fez este pedido, pode ignorar este email.";

  return {
    subject: `O seu pedido de orçamento a ${businessName} foi enviado`,
    html: renderEmail({
      title: "O seu pedido foi enviado",
      preheader: `${safeBusinessName} já pode ver o seu pedido de orçamento.`,
      content: [
        emailParagraph(
          `<strong>${safeBusinessName}</strong> já pode ver o pedido de orçamento que enviou através da ${TERRA.siteName}.`
        ),
        emailParagraph(nextStep),
        emailParagraph(
          "Se tiver pressa, encontra os contactos na página do negócio."
        ),
        emailButton("Ver página do negócio", businessUrl),
        emailNote(notYou)
      ].join("")
    }),
    text: `O seu pedido foi enviado

${businessName} já pode ver o pedido de orçamento que enviou através da ${TERRA.siteName}.

${nextStep}

Se tiver pressa, encontra os contactos na página do negócio:
${businessUrl}

${notYou}`
  };
}
