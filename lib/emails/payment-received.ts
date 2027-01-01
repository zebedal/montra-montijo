import type Stripe from "stripe";

import {
  getInvoiceNif,
  needsInvoiceReceipt
} from "../invoicexpress/invoice-receipt";
import {
  emailButton,
  emailDetails,
  emailPanel,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "./template";
import { TERRA } from "@/lib/terra";

const PORTAL_URL = "https://www.portaldasfinancas.gov.pt";

const paidDateFormatter = new Intl.DateTimeFormat("pt-PT", {
  timeZone: "Europe/Lisbon",
  day: "2-digit",
  month: "2-digit",
  year: "numeric"
});

/**
 * Com a emissão automática desligada, cada pagamento obriga a emitir uma fatura
 * à mão. Com ela ligada, as renovações não precisam de aviso.
 */
export function shouldNotifyPayment(
  invoice: Pick<Stripe.Invoice, "status" | "amount_paid" | "billing_reason">,
  invoicingEnabled: boolean
) {
  return (
    needsInvoiceReceipt(invoice) &&
    (!invoicingEnabled || invoice.billing_reason !== "subscription_cycle")
  );
}

function getReason(billingReason: Stripe.Invoice["billing_reason"]) {
  if (billingReason === "subscription_create") return "Nova adesão";
  if (billingReason === "subscription_cycle") return "Renovação";
  if (billingReason === "subscription_update") return "Mudança de plano";
  return "Outro pagamento";
}

export function buildPaymentReceivedEmail({
  invoice,
  planLabel,
  invoicingEnabled
}: {
  invoice: Stripe.Invoice;
  planLabel: string;
  invoicingEnabled: boolean;
}) {
  const customer =
    invoice.customer_name || invoice.customer_email || "Sem nome";
  const amount = `${(invoice.amount_paid / 100).toFixed(2).replace(".", ",")} €`;
  const address = invoice.customer_address;
  const paidAt = invoice.status_transitions?.paid_at ?? invoice.created;
  const intro = `Entrou um pagamento de ${amount} do Plano ${planLabel}.`;
  const nextStep = invoicingEnabled
    ? "A fatura-recibo é emitida automaticamente. Se falhar, segue outro aviso."
    : "A emissão automática está desligada. Emita a fatura-recibo no Portal das Finanças, com o CAE 58190 e a data do pagamento, no prazo de cinco dias úteis.";

  const rows: Array<[label: string, value: string]> = [
    ["Motivo", getReason(invoice.billing_reason)],
    ["Cliente", customer],
    ["Email", invoice.customer_email ?? "Não indicado"],
    ["NIF", getInvoiceNif(invoice.customer_tax_ids) ?? "Sem NIF válido"],
    [
      "Morada",
      [address?.line1, address?.line2, address?.postal_code, address?.city]
        .filter(Boolean)
        .join(", ") || "Não indicada"
    ],
    ["Valor", amount],
    ["Data do pagamento", paidDateFormatter.format(paidAt * 1000)],
    ["Pagamento no Stripe", invoice.number ?? invoice.id ?? "Sem número"]
  ];

  return {
    subject: invoicingEnabled
      ? `Novo pagamento: ${customer}`
      : `Novo pagamento, falta a fatura: ${customer}`,
    html: renderEmail({
      title: "Recebeu um pagamento",
      preheader: intro,
      content: [
        emailParagraph(intro),
        emailPanel(nextStep),
        emailDetails(rows.map(([label, value]) => [label, escapeHtml(value)])),
        invoicingEnabled
          ? ""
          : emailButton("Abrir o Portal das Finanças", PORTAL_URL)
      ].join(""),
      footer: `Aviso interno da ${TERRA.siteName}.`
    }),
    text: [
      intro,
      nextStep,
      rows.map(([label, value]) => `${label}: ${value}`).join("\n"),
      invoicingEnabled ? "" : PORTAL_URL
    ]
      .filter(Boolean)
      .join("\n\n")
  };
}
