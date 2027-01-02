import {
  emailButton,
  emailNote,
  emailLink,
  emailPanel,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "@/lib/emails/template";
import { getBusinessPlanLabel, type PaidBusinessPlan } from "@/lib/business-plan";
import { resend } from "@/lib/resend/server";
import { getSiteUrl } from "@/lib/site-url";
import { MONTRA_SENDER, MONTRA_EMAIL } from "@/lib/montra-email";
import { TERRA } from "@/lib/terra";

type SendPlanActivatedEmailParams = {
  email: string;
  businessName: string;
  businessSlug: string;
  plan: PaidBusinessPlan;
  currentPeriodEnd: string | null;
};

const PLAN_BENEFITS: Record<PaidBusinessPlan, string> = {
  featured:
    "O negócio passa a ter prioridade nas pesquisas e listagens, presença na página inicial, botão de ação próprio e estatísticas.",
  premium:
    "O negócio passa a ter prioridade nas pesquisas e listagens, presença na página inicial, botão de ação próprio, estatísticas e campanhas na página inicial."
};

const SOCIAL_POST_NOTE = `O plano inclui uma publicação por negócio nas redes sociais da ${TERRA.siteName}, feita durante o primeiro mês pago. Para a prepararmos, confirme que a página tem pelo menos uma boa fotografia sua.`;

export async function sendPlanActivatedEmail({
  email,
  businessName,
  businessSlug,
  plan,
  currentPeriodEnd
}: SendPlanActivatedEmailParams) {
  const businessUrl = `${getSiteUrl()}/negocio/${businessSlug}`;
  const clientAreaUrl = `${getSiteUrl()}/area-cliente`;
  const planLabel = getBusinessPlanLabel(plan);
  const safeBusinessName = escapeHtml(businessName);
  const benefits = PLAN_BENEFITS[plan];

  const renewal = currentPeriodEnd
    ? `A subscrição renova-se automaticamente a ${new Intl.DateTimeFormat(
        "pt-PT",
        {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "Europe/Lisbon"
        }
      ).format(new Date(currentPeriodEnd))}.`
    : "A subscrição renova-se automaticamente todos os meses.";
  const cancellation =
    "Pode cancelar quando quiser, na área de cliente, sem fidelização.";

  const { error } = await resend.emails.send({
    from: MONTRA_SENDER,
    to: email,
    subject: `O plano ${planLabel} de ${businessName} está ativo`,
    html: renderEmail({
      title: `O plano ${planLabel} está ativo`,
      preheader: `O plano ${planLabel} de ${safeBusinessName} já está ativo.`,
      content: [
        emailParagraph(
          `O plano ${planLabel} do negócio <strong>${safeBusinessName}</strong> já está ativo. Obrigado por apoiar a ${TERRA.siteName}.`
        ),
        emailPanel(benefits),
        emailParagraph(SOCIAL_POST_NOTE),
        emailParagraph(`${renewal} ${cancellation}`),
        emailButton("Abrir área de cliente", clientAreaUrl),
        emailNote(`Veja a ${emailLink("página do negócio", businessUrl)}.`)
      ].join("")
    }),
    text: `
O plano ${planLabel} está ativo

O plano ${planLabel} do negócio ${businessName} já está ativo. Obrigado por apoiar a ${TERRA.siteName}.

${benefits}

${SOCIAL_POST_NOTE}

${renewal} ${cancellation}

Área de cliente:
${clientAreaUrl}

Página do negócio:
${businessUrl}

Precisa de ajuda?
${MONTRA_EMAIL}
    `.trim()
  });

  if (error) {
    console.error("Erro ao enviar email de ativação do plano:", error);
    throw new Error("Não foi possível enviar o email de ativação do plano.");
  }
}
