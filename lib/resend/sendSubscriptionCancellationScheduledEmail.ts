import {
  emailButton,
  emailLink,
  emailNote,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "@/lib/emails/template";
import { getBusinessPlanLabel, type PaidBusinessPlan } from "@/lib/business-plan";
import { resend } from "@/lib/resend/server";
import { getSiteUrl } from "@/lib/site-url";
import { MONTRA_SENDER, MONTRA_EMAIL } from "@/lib/montra-email";

type SendSubscriptionCancellationScheduledEmailParams = {
  email: string;
  businessName: string;
  businessSlug: string;
  currentPeriodEnd: string;
  plan: PaidBusinessPlan;
};

export async function sendSubscriptionCancellationScheduledEmail({
  email,
  businessName,
  businessSlug,
  currentPeriodEnd,
  plan
}: SendSubscriptionCancellationScheduledEmailParams) {
  const businessUrl = `${getSiteUrl()}/negocio/${businessSlug}`;
  const clientAreaUrl = `${getSiteUrl()}/area-cliente`;
  const planLabel = getBusinessPlanLabel(plan);
  const safeBusinessName = escapeHtml(businessName);

  const formattedEndDate = new Intl.DateTimeFormat("pt-PT", {
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(new Date(currentPeriodEnd));

  const { data, error } = await resend.emails.send({
    from: MONTRA_SENDER,
    to: email,
    subject: `Cancelamento do plano ${planLabel} agendado para ${businessName}`,
    html: renderEmail({
      title: `Cancelamento do plano ${planLabel} agendado`,
      preheader: `O cancelamento do plano ${planLabel} de ${safeBusinessName} foi agendado.`,
      content: [
        emailParagraph(
          `O cancelamento da subscrição ${planLabel} do negócio <strong>${safeBusinessName}</strong> foi agendado.`
        ),
        emailParagraph(
          `O plano ${planLabel} continuará ativo até <strong>${formattedEndDate}</strong>. Depois dessa data, o negócio continuará publicado com o plano gratuito.`
        ),
        emailButton("Abrir área de cliente", clientAreaUrl),
        emailNote(
          `A ${emailLink("página pública do negócio", businessUrl)} continua disponível.`
        )
      ].join("")
    }),
    text: `
Cancelamento do plano ${planLabel} agendado

O cancelamento da subscrição ${planLabel} do negócio ${businessName} foi agendado.

O plano ${planLabel} continuará ativo até ${formattedEndDate}.

Depois dessa data, o negócio continuará publicado com o plano gratuito.

Área de cliente:
${clientAreaUrl}

Página do negócio:
${businessUrl}

Precisa de ajuda?
${MONTRA_EMAIL}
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
