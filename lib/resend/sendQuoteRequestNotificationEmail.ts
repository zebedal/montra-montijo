import "server-only";

import {
  emailButton,
  emailDetails,
  emailNote,
  emailPanel,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "@/lib/emails/template";
import { resend } from "@/lib/resend/server";
import { quoteRequestTimingLabels, type QuoteRequestTiming } from "@/lib/quote-request";
import { getSiteUrl } from "@/lib/site-url";
import { MONTRA_SENDER } from "@/lib/montra-email";
import { TERRA } from "@/lib/terra";

type Params = {
  to: string;
  businessName: string;
  requesterName: string;
  requesterPhone: string | null;
  requesterEmail: string | null;
  description: string;
  locality: string;
  timing: QuoteRequestTiming;
};

export async function sendQuoteRequestNotificationEmail({
  to,
  businessName,
  requesterName,
  requesterPhone,
  requesterEmail,
  description,
  locality,
  timing
}: Params) {
  const inboxUrl = `${getSiteUrl()}/area-cliente/pedidos-orcamento`;
  const safeDescription = escapeHtml(description).replaceAll("\n", "<br />");

  const { data, error } = await resend.emails.send({
    from: MONTRA_SENDER,
    to,
    subject: `Novo pedido de orçamento para ${businessName}`,
    html: renderEmail({
      title: "Recebeu um pedido de orçamento",
      preheader: `Um potencial cliente contactou ${escapeHtml(businessName)}.`,
      content: [
        emailParagraph(
          `Um potencial cliente contactou <strong>${escapeHtml(businessName)}</strong> através da ${TERRA.siteName}.`
        ),
        emailDetails([
          ["Nome", `<strong>${escapeHtml(requesterName)}</strong>`],
          [
            "Telefone",
            requesterPhone ? escapeHtml(requesterPhone) : "Não indicado"
          ],
          ["Email", requesterEmail ? escapeHtml(requesterEmail) : "Não indicado"],
          ["Localidade", escapeHtml(locality)],
          ["Quando", quoteRequestTimingLabels[timing]]
        ]),
        emailPanel(`<strong>Descrição</strong><br>${safeDescription}`),
        emailButton("Ver pedido na área de cliente", inboxUrl),
        emailNote(
          "Depois de responder, carregue em «Já respondi» na área de cliente. Se o pedido continuar como novo ao fim de dois dias, enviamos um único lembrete."
        )
      ].join("")
    })
  });

  if (error) {
    throw new Error(`Erro ao enviar pedido de orçamento: ${error.message}`);
  }

  return data;
}
