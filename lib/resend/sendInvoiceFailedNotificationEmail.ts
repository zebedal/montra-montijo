import "server-only";

import {
  emailDetails,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "@/lib/emails/template";
import { MONTRA_EMAIL, MONTRA_SENDER } from "@/lib/montra-email";
import { resend } from "@/lib/resend/server";
import { TERRA } from "@/lib/terra";

type Params = {
  invoiceNumber: string;
  customerName: string;
  amount: number;
  reason: string;
};

export async function sendInvoiceFailedNotificationEmail({
  invoiceNumber,
  customerName,
  amount,
  reason
}: Params) {
  const { error } = await resend.emails.send({
    from: MONTRA_SENDER,
    to: MONTRA_EMAIL,
    subject: `Fatura por emitir: ${customerName}`,
    html: renderEmail({
      title: "Há uma fatura por emitir",
      preheader: "Um cliente pagou, mas a fatura-recibo não saiu.",
      content: [
        emailParagraph(
          "O pagamento entrou, mas a fatura-recibo ainda não ficou concluída no InvoiceXpress. O site volta a tentar durante cerca de três dias. Se o problema continuar, confirme no InvoiceXpress se o documento existe antes de o emitir à mão."
        ),
        emailDetails([
          ["Cliente", escapeHtml(customerName)],
          ["Valor", `${amount.toFixed(2).replace(".", ",")} €`],
          ["Pagamento no Stripe", escapeHtml(invoiceNumber)],
          ["Motivo", escapeHtml(reason)]
        ])
      ].join(""),
      footer: `Aviso interno da ${TERRA.siteName}.`
    })
  });

  if (error) throw new Error(`Erro ao avisar da fatura: ${error.message}`);
}
