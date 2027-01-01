import "server-only";

import {
  emailButton,
  emailLink,
  emailNote,
  emailPanel,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "@/lib/emails/template";
import { formatFreeMonthEnd } from "@/lib/free-month";
import { MONTRA_EMAIL, MONTRA_SENDER } from "@/lib/montra-email";
import { resend } from "@/lib/resend/server";
import { getSiteUrl } from "@/lib/site-url";
import { TERRA } from "@/lib/terra";

type Params = {
  email: string;
  businessId: string;
  businessName: string;
  businessSlug: string;
  /** Fim do mês de Destaque oferecido, se o negócio o recebeu. */
  freeMonthEndsAt: string | null;
};

export async function sendBusinessClaimApprovedEmail({
  email,
  businessId,
  businessName,
  businessSlug,
  freeMonthEndsAt
}: Params) {
  const siteUrl = getSiteUrl();
  const editUrl = `${siteUrl}/area-cliente/negocio/${encodeURIComponent(businessId)}/editar`;
  const businessUrl = `${siteUrl}/negocio/${encodeURIComponent(businessSlug)}`;
  const safeBusinessName = escapeHtml(businessName);
  const freeMonth = freeMonthEndsAt
    ? {
        title: "Oferecemos-lhe um mês de Destaque",
        body: `Até ${formatFreeMonthEnd(freeMonthEndsAt)}, a sua ficha aparece antes das gratuitas e pode ver na área de cliente quantas visitas e contactos recebe. Não pedimos cartão e não há cobrança no fim.`
      }
    : null;

  const { data, error } = await resend.emails.send({
    from: MONTRA_SENDER,
    to: email,
    subject: `Já pode gerir ${businessName} na ${TERRA.siteName}`,
    text: `O seu pedido foi aprovado

Já pode gerir a ficha de ${businessName} na ${TERRA.siteName}. Comece por confirmar os contactos e os horários e por acrescentar fotografias.
${freeMonth ? `\n${freeMonth.title}\n${freeMonth.body}\n` : ""}
Gerir a minha ficha:
${editUrl}

Ver a página pública:
${businessUrl}

Precisa de ajuda?
${MONTRA_EMAIL}`,
    html: renderEmail({
      title: "O seu pedido foi aprovado",
      preheader: `Já pode gerir a ficha de ${safeBusinessName}.`,
      content: [
        emailParagraph(
          `Já pode gerir a ficha de <strong>${safeBusinessName}</strong> na ${TERRA.siteName}.`
        ),
        emailParagraph(
          "Comece por confirmar os contactos e os horários e por acrescentar fotografias."
        ),
        freeMonth
          ? emailPanel(`<strong>${freeMonth.title}</strong><br>${freeMonth.body}`)
          : "",
        emailButton("Gerir a minha ficha", editUrl),
        emailNote(emailLink("Ver a página pública", businessUrl))
      ].join("")
    })
  });

  if (error) {
    throw new Error(`Erro ao enviar email de aprovação: ${error.message}`);
  }

  return data;
}
