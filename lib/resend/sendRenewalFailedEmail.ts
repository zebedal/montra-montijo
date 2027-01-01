import {
  emailButton,
  emailNote,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "@/lib/emails/template";
import { getBusinessPlanLabel, type PaidBusinessPlan } from "@/lib/business-plan";
import { resend } from "@/lib/resend/server";
import { getSiteUrl } from "@/lib/site-url";
import { MONTRA_SENDER, MONTRA_EMAIL } from "@/lib/montra-email";

type SendRenewalFailedEmailParams = {
  email: string;
  businessName: string;
  plan: PaidBusinessPlan;
};

export async function sendRenewalFailedEmail({
  email,
  businessName,
  plan
}: SendRenewalFailedEmailParams) {
  const clientAreaUrl = `${getSiteUrl()}/area-cliente`;
  const planLabel = getBusinessPlanLabel(plan);
  const safeBusinessName = escapeHtml(businessName);

  const status =
    "O plano continua ativo por agora e vamos voltar a tentar a cobrança nos próximos dias. Se não for possível, o negócio passa para o plano Gratuito.";
  const steps =
    "Para resolver já, abra a área de cliente, escolha a subscrição do negócio e carregue em “Trocar método de pagamento”. Tentamos logo a cobrança em falta.";

  const { error } = await resend.emails.send({
    from: MONTRA_SENDER,
    to: email,
    subject: `Não conseguimos cobrar o plano ${planLabel} de ${businessName}`,
    html: renderEmail({
      title: "Não conseguimos cobrar a mensalidade",
      preheader: `A mensalidade do plano ${planLabel} de ${safeBusinessName} ficou por cobrar.`,
      content: [
        emailParagraph(
          `O pagamento da mensalidade do plano ${planLabel} do negócio <strong>${safeBusinessName}</strong> foi recusado.`
        ),
        emailParagraph(status),
        emailParagraph(steps),
        emailButton("Abrir área de cliente", clientAreaUrl),
        emailNote("Se entretanto já resolveu, pode ignorar este email.")
      ].join("")
    }),
    text: `
Não conseguimos cobrar a mensalidade

O pagamento da mensalidade do plano ${planLabel} do negócio ${businessName} foi recusado.

${status}

${steps}

Área de cliente:
${clientAreaUrl}

Se entretanto já resolveu, pode ignorar este email.

Precisa de ajuda?
${MONTRA_EMAIL}
    `.trim()
  });

  if (error) {
    console.error("Erro ao enviar email de mensalidade em falta:", error);
    throw new Error("Não foi possível enviar o email de mensalidade em falta.");
  }
}
