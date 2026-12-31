import {
  emailButton,
  emailLink,
  emailNote,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "@/lib/emails/template";
import { resend } from "@/lib/resend/server";

type SendSubscriptionCancelledEmailParams = {
  email: string;
  businessName: string;
  businessSlug: string;
};

export async function sendSubscriptionCancelledEmail({
  email,
  businessName,
  businessSlug
}: SendSubscriptionCancelledEmailParams) {
  const businessUrl = `https://www.montramontijo.pt/negocio/${businessSlug}`;
  const clientAreaUrl = "https://www.montramontijo.pt/area-cliente";
  const safeBusinessName = escapeHtml(businessName);

  const { data, error } = await resend.emails.send({
    from: "Montra Montijo <geral@montramontijo.pt>",
    to: email,
    subject: `A subscrição Premium de ${businessName} terminou`,
    html: renderEmail({
      title: "A sua subscrição Premium terminou",
      preheader: `A subscrição Premium de ${safeBusinessName} terminou.`,
      content: [
        emailParagraph(
          `A subscrição Premium do negócio <strong>${safeBusinessName}</strong> terminou.`
        ),
        emailParagraph(
          "O negócio continuará publicado na Montra Montijo com o plano gratuito, mas deixará de beneficiar das funcionalidades e do destaque associados ao plano Premium."
        ),
        emailButton("Abrir área de cliente", clientAreaUrl),
        emailNote(
          `A ${emailLink("página pública do seu negócio", businessUrl)} continua disponível.`
        )
      ].join("")
    }),
    text: `
A sua subscrição Premium terminou

A subscrição Premium do negócio ${businessName} terminou.

O negócio continuará publicado na Montra Montijo com o plano gratuito, mas deixará de beneficiar das funcionalidades e do destaque associados ao plano Premium.

Área de cliente:
${clientAreaUrl}

Página do negócio:
${businessUrl}

Precisa de ajuda?
geral@montramontijo.pt
    `.trim()
  });

  if (error) {
    console.error("Erro ao enviar email de cancelamento da subscrição:", error);

    throw new Error(
      "Não foi possível enviar o email de cancelamento da subscrição."
    );
  }

  return data;
}
