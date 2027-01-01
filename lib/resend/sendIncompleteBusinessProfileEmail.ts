import "server-only";

import { getMonthlyReportSiteUrl } from "@/lib/resend/monthlyReportPreferences";
import {
  emailButton,
  emailLink,
  emailPanel,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "@/lib/emails/template";
import { resend } from "@/lib/resend/server";
import { MONTRA_SENDER } from "@/lib/montra-email";
import { TERRA } from "@/lib/terra";
import { THEME } from "@/terra/theme";

const COLORS = THEME.email;

type SendIncompleteBusinessProfileEmailParams = {
  email: string;
  businessId: string;
  businessName: string;
  completion: number;
  missingItems: string[];
  unsubscribeUrl: string;
};

export async function sendIncompleteBusinessProfileEmail({
  email,
  businessId,
  businessName,
  completion,
  missingItems,
  unsubscribeUrl
}: SendIncompleteBusinessProfileEmailParams) {
  const siteUrl = getMonthlyReportSiteUrl();
  const editUrl = `${siteUrl}/area-cliente/negocio/${encodeURIComponent(
    businessId
  )}/editar`;
  const safeBusinessName = escapeHtml(businessName);
  const safeMissingItems = missingItems.map(escapeHtml);

  const { data, error } = await resend.emails.send({
    from: MONTRA_SENDER,
    to: email,
    subject: `Complete a página de ${businessName} na ${TERRA.siteName}`,
    headers: {
      "List-Unsubscribe": `<${unsubscribeUrl}>`
    },
    html: renderEmail({
      title: `Complete a página de ${safeBusinessName}`,
      preheader: `Faltam apenas alguns detalhes para completar a página de ${safeBusinessName}.`,
      content: [
        emailParagraph(
          "Um perfil completo ajuda potenciais clientes a compreender melhor o negócio e a entrar em contacto com mais confiança."
        ),
        `<p style="margin:24px 0 8px;font-size:14px;font-weight:700;color:${COLORS.strong};">Perfil ${completion}% completo</p>
        <div style="height:10px;overflow:hidden;border-radius:999px;background:${COLORS.track};"><div style="width:${completion}%;height:10px;border-radius:999px;background:${COLORS.button};"></div></div>`,
        emailPanel(
          `<strong style="color:${COLORS.strong};">Ainda pode adicionar:</strong>
          <ul style="margin:8px 0 0;padding-left:22px;">${safeMissingItems.map((item) => `<li>${item}</li>`).join("")}</ul>`
        ),
        emailButton("Completar o perfil", editUrl)
      ].join(""),
      footer: `Este é um lembrete único. Se não pretender receber relatórios e recomendações, ${emailLink("pode cancelar automaticamente", unsubscribeUrl)}.`
    }),
    text: `
Complete a página de ${businessName}

Perfil ${completion}% completo

Um perfil completo ajuda potenciais clientes a compreender melhor o negócio e a entrar em contacto com mais confiança.

Ainda pode adicionar:
${missingItems.map((item) => `- ${item}`).join("\n")}

Completar o perfil:
${editUrl}

Cancelar relatórios e recomendações:
${unsubscribeUrl}
    `.trim()
  });

  if (error) {
    console.error("Erro ao enviar lembrete de perfil incompleto:", error);
    throw new Error("Não foi possível enviar o lembrete de perfil incompleto.");
  }

  return data;
}
