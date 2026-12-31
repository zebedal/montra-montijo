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

type SendSubscriptionCancelledEmailParams = {
  email: string;
  businessName: string;
  businessSlug: string;
  plan: PaidBusinessPlan;
  paymentFailed: boolean;
};

export async function sendSubscriptionCancelledEmail({
  email,
  businessName,
  businessSlug,
  plan,
  paymentFailed
}: SendSubscriptionCancelledEmailParams) {
  const businessUrl = `https://www.montramontijo.pt/negocio/${businessSlug}`;
  const clientAreaUrl = "https://www.montramontijo.pt/area-cliente";
  const planLabel = getBusinessPlanLabel(plan);
  const reasonText = paymentFailed
    ? " porque não foi possível cobrar o pagamento. Pode voltar a ativar um plano quando quiser, na área de cliente"
    : "";
  const safeBusinessName = escapeHtml(businessName);

  const { data, error } = await resend.emails.send({
    from: "Montra Montijo <geral@montramontijo.pt>",
    to: email,
    subject: `A subscrição ${planLabel} de ${businessName} terminou`,
    html: renderEmail({
      title: `A sua subscrição ${planLabel} terminou`,
      preheader: `A subscrição ${planLabel} de ${safeBusinessName} terminou.`,
      content: [
        emailParagraph(
          `A subscrição ${planLabel} do negócio <strong>${safeBusinessName}</strong> terminou${reasonText}.`
        ),
        emailParagraph(
          `O negócio continuará publicado na Montra Montijo com o plano gratuito, mas deixará de beneficiar das funcionalidades e do destaque associados ao plano ${planLabel}.`
        ),
        emailButton("Abrir área de cliente", clientAreaUrl),
        emailNote(
          `A ${emailLink("página pública do seu negócio", businessUrl)} continua disponível.`
        )
      ].join("")
    }),
    text: `
A sua subscrição ${planLabel} terminou

A subscrição ${planLabel} do negócio ${businessName} terminou${reasonText}.

O negócio continuará publicado na Montra Montijo com o plano gratuito, mas deixará de beneficiar das funcionalidades e do destaque associados ao plano ${planLabel}.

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
