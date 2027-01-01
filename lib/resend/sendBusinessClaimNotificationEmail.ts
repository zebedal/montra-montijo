import "server-only";

import {
  emailButton,
  emailDetails,
  emailPanel,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "@/lib/emails/template";
import { resend } from "@/lib/resend/server";
import { MONTRA_EMAIL, MONTRA_SENDER } from "@/lib/montra-email";
import { getSiteUrl } from "@/lib/site-url";
import { TERRA } from "@/lib/terra";

const roleLabels: Record<string, string> = {
  owner: "Proprietário",
  manager: "Gerente ou responsável",
  employee: "Colaborador",
  agency: "Gestão digital do negócio",
  other: "Outra relação"
};

type Params = {
  claimId: string;
  businessName: string;
  claimantName: string;
  claimantEmail: string;
  roleInBusiness: string;
  phone?: string;
  message?: string;
};

export async function sendBusinessClaimNotificationEmail({
  claimId,
  businessName,
  claimantName,
  claimantEmail,
  roleInBusiness,
  phone,
  message
}: Params) {
  const adminClaimsUrl = `${getSiteUrl()}/admin/reivindicacoes`;
  const safeBusinessName = escapeHtml(businessName);
  const safeClaimantName = escapeHtml(claimantName);
  const safeClaimantEmail = escapeHtml(claimantEmail);
  const safePhone = phone ? escapeHtml(phone) : "Não indicado";
  const safeRole = escapeHtml(roleLabels[roleInBusiness] ?? roleInBusiness);
  const safeMessage = message
    ? escapeHtml(message).replaceAll("\n", "<br />")
    : "Sem informação adicional.";

  const { data, error } = await resend.emails.send({
    from: MONTRA_SENDER,
    to: MONTRA_EMAIL,
    subject: `Nova reivindicação: ${businessName}`,
    html: renderEmail({
      title: "Nova reivindicação de negócio",
      preheader: `Novo pedido para gerir ${safeBusinessName}.`,
      content: [
        emailParagraph(
          `Foi enviado um novo pedido para gerir <strong>${safeBusinessName}</strong>.`
        ),
        emailDetails([
          ["Nome", `<strong>${safeClaimantName}</strong>`],
          ["Email", safeClaimantEmail],
          ["Telefone", safePhone],
          ["Relação", safeRole],
          ["ID do pedido", escapeHtml(claimId)]
        ]),
        emailPanel(`<strong>Informação adicional</strong><br>${safeMessage}`),
        emailButton("Analisar reivindicação", adminClaimsUrl)
      ].join(""),
      footer: `Aviso interno da ${TERRA.siteName}.`
    })
  });

  if (error) {
    throw new Error(`Erro ao enviar notificação de reivindicação: ${error.message}`);
  }

  return data;
}
