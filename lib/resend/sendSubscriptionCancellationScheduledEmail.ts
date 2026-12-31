import {
  emailButton,
  emailLink,
  emailNote,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "@/lib/emails/template";
import { resend } from "@/lib/resend/server";

type SendSubscriptionCancellationScheduledEmailParams = {
  email: string;
  businessName: string;
  businessSlug: string;
  currentPeriodEnd: string;
};

export async function sendSubscriptionCancellationScheduledEmail({
  email,
  businessName,
  businessSlug,
  currentPeriodEnd
}: SendSubscriptionCancellationScheduledEmailParams) {
  const businessUrl = `https://www.montramontijo.pt/negocio/${businessSlug}`;
  const clientAreaUrl = "https://www.montramontijo.pt/area-cliente";
  const safeBusinessName = escapeHtml(businessName);

  const formattedEndDate = new Intl.DateTimeFormat("pt-PT", {
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(new Date(currentPeriodEnd));

  const { data, error } = await resend.emails.send({
    from: "Montra Montijo <geral@montramontijo.pt>",
    to: email,
    subject: `Cancelamento Premium agendado para ${businessName}`,
    html: renderEmail({
      title: "Cancelamento Premium agendado",
      preheader: `O cancelamento Premium de ${safeBusinessName} foi agendado.`,
      content: [
        emailParagraph(
          `O cancelamento da subscrição Premium do negócio <strong>${safeBusinessName}</strong> foi agendado.`
        ),
        emailParagraph(
          `O plano Premium continuará ativo até <strong>${formattedEndDate}</strong>. Depois dessa data, o negócio continuará publicado com o plano gratuito.`
        ),
        emailButton("Abrir área de cliente", clientAreaUrl),
        emailNote(
          `A ${emailLink("página pública do negócio", businessUrl)} continua disponível.`
        )
      ].join("")
    }),
    text: `
Cancelamento Premium agendado

O cancelamento da subscrição Premium do negócio ${businessName} foi agendado.

O plano Premium continuará ativo até ${formattedEndDate}.

Depois dessa data, o negócio continuará publicado com o plano gratuito.

Área de cliente:
${clientAreaUrl}

Página do negócio:
${businessUrl}

Precisa de ajuda?
geral@montramontijo.pt
    `.trim()
  });

  if (error) {
    console.error("Erro ao enviar email de cancelamento agendado:", error);

    throw new Error(
      "Não foi possível enviar o email de cancelamento agendado."
    );
  }

  return data;
}
