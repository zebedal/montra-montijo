import "server-only";

import {
  emailButton,
  emailDetails,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "@/lib/emails/template";
import { resend } from "@/lib/resend/server";
import { MONTRA_EMAIL, MONTRA_SENDER } from "@/lib/montra-email";
import { getSiteUrl } from "@/lib/site-url";
import { TERRA } from "@/lib/terra";

type Params = {
  businessName: string;
  businessSlug: string;
  creatorEmail?: string;
  plan: "free" | "featured" | "premium";
};

export async function sendNewBusinessNotificationEmail({
  businessName,
  businessSlug,
  creatorEmail,
  plan
}: Params) {
  const businessUrl = `${getSiteUrl()}/negocio/${businessSlug}`;
  const safeBusinessName = escapeHtml(businessName);
  const safeCreatorEmail = creatorEmail
    ? escapeHtml(creatorEmail)
    : "Não disponível";
  const planLabels = {
    free: "Gratuito",
    featured: "Destaque",
    premium: "Premium"
  };

  const { data, error } = await resend.emails.send({
    from: MONTRA_SENDER,
    to: MONTRA_EMAIL,
    subject: `Novo negócio na Montra: ${businessName}`,
    html: renderEmail({
      title: "Novo negócio adicionado",
      preheader: `${safeBusinessName} acaba de ser publicado.`,
      content: [
        emailParagraph(
          `<strong>${safeBusinessName}</strong> acaba de ser publicado na ${TERRA.siteName}.`
        ),
        emailDetails([
          ["Plano", planLabels[plan]],
          ["Criado por", safeCreatorEmail]
        ]),
        emailButton("Ver negócio", businessUrl)
      ].join(""),
      footer: `Aviso interno da ${TERRA.siteName}.`
    })
  });

  if (error) {
    throw new Error(
      `Erro ao enviar notificação de novo negócio: ${error.message}`
    );
  }

  return data;
}
