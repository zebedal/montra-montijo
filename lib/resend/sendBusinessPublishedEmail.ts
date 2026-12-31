import {
  emailButton,
  emailLink,
  emailNote,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "@/lib/emails/template";
import { resend } from "@/lib/resend/server";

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
  const businessUrl = `https://www.montramontijo.pt/negocio/${businessSlug}`;
  const clientAreaUrl = "https://www.montramontijo.pt/area-cliente";
  const safeBusinessName = escapeHtml(businessName);

  const planMessage =
    plan === "premium"
      ? "O plano Premium está ativo e a página pública do seu negócio já pode ser consultada."
      : "A página pública do seu negócio já pode ser consultada na Montra Montijo.";

  const { data, error } = await resend.emails.send({
    from: "Montra Montijo <geral@montramontijo.pt>",
    to: email,
    subject: `${businessName} já está publicado na Montra Montijo`,
    html: renderEmail({
      title: "O seu negócio já está publicado",
      preheader: `${safeBusinessName} já está publicado na Montra Montijo.`,
      content: [
        emailParagraph(
          `O negócio <strong>${safeBusinessName}</strong> foi publicado com sucesso na Montra Montijo.`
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

O negócio ${businessName} foi publicado com sucesso na Montra Montijo.

${planMessage}

Ver negócio:
${businessUrl}

Área de cliente:
${clientAreaUrl}

Precisa de ajuda?
geral@montramontijo.pt
    `.trim()
  });

  if (error) {
    console.error("Erro ao enviar email de negócio publicado:", error);

    throw new Error("Não foi possível enviar o email de negócio publicado.");
  }

  return data;
}
