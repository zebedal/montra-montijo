import {
  emailButton,
  emailLink,
  emailNote,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "@/lib/emails/template";
import { resend } from "@/lib/resend/server";
import { getSiteUrl } from "@/lib/site-url";
import { TERRA } from "@/lib/terra";
import { MONTRA_SENDER, MONTRA_EMAIL } from "@/lib/montra-email";

type SendBusinessPublishedEmailParams = {
  email: string;
  businessName: string;
  businessSlug: string;
  plan: "free" | "featured" | "premium";
};

export async function sendBusinessPublishedEmail({
  email,
  businessName,
  businessSlug,
  plan
}: SendBusinessPublishedEmailParams) {
  const businessUrl = `${getSiteUrl()}/negocio/${businessSlug}`;
  const clientAreaUrl = `${getSiteUrl()}/area-cliente`;
  const safeBusinessName = escapeHtml(businessName);

  const planMessage =
    plan === "premium"
      ? "O plano Premium está ativo e a página pública do seu negócio já pode ser consultada."
      : `A página pública do seu negócio já pode ser consultada na ${TERRA.siteName}.`;

  const { data, error } = await resend.emails.send({
    from: MONTRA_SENDER,
    to: email,
    subject: `${businessName} já está publicado na ${TERRA.siteName}`,
    html: renderEmail({
      title: "O seu negócio já está publicado",
      preheader: `${safeBusinessName} já está publicado na ${TERRA.siteName}.`,
      content: [
        emailParagraph(
          `O negócio <strong>${safeBusinessName}</strong> foi publicado com sucesso na ${TERRA.siteName}.`
        ),
        emailParagraph(planMessage),
        emailButton("Ver o meu negócio", businessUrl),
        emailNote(
          `Pode continuar a gerir os dados, imagens, contactos e subscrição do seu negócio na ${emailLink("área de cliente", clientAreaUrl)}.`
        )
      ].join("")
    }),
    text: `
O seu negócio já está publicado

O negócio ${businessName} foi publicado com sucesso na ${TERRA.siteName}.

${planMessage}

Ver negócio:
${businessUrl}

Área de cliente:
${clientAreaUrl}

Precisa de ajuda?
${MONTRA_EMAIL}
    `.trim()
  });

  if (error) {
    console.error("Erro ao enviar email de negócio publicado:", error);

    throw new Error("Não foi possível enviar o email de negócio publicado.");
  }

  return data;
}
