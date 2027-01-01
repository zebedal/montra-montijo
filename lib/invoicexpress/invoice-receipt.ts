import type Stripe from "stripe";
import { TERRA } from "@/lib/terra";

/**
 * A Montra está no regime de isenção de IVA (artigo 53.º do CIVA). Se passar ao
 * regime normal, é preciso mudar estas duas constantes: ver `docs/faturacao.md`.
 */
const TAX_NAME = "IVA0";
const TAX_EXEMPTION_CODE = "M10";

export type InvoiceReceiptRequest = {
  proprietary_uid: string;
  invoice: {
    date: string;
    due_date: string;
    reference: string;
    tax_exemption: string;
    client: {
      name: string;
      code: string;
      email?: string;
      address?: string;
      city?: string;
      postal_code?: string;
      country?: string;
      fiscal_id?: string;
    };
    items: {
      name: string;
      description: string;
      unit_price: string;
      quantity: string;
      tax: { name: string };
    }[];
  };
};

/** Confirma os nove dígitos e o dígito de controlo. */
export function isValidNif(nif: string) {
  if (!/^\d{9}$/.test(nif)) return false;

  const sum = [...nif.slice(0, 8)].reduce(
    (total, digit, index) => total + Number(digit) * (9 - index),
    0
  );
  const remainder = sum % 11;

  return Number(nif[8]) === (remainder < 2 ? 0 : 11 - remainder);
}

/** O Stripe guarda o NIF com o prefixo do país, por exemplo PT123456789. */
export function getInvoiceNif(
  taxIds: { type: string; value: string | null }[] | null | undefined
) {
  const taxId = taxIds?.find(({ type }) => type === "eu_vat")?.value;
  const nif = taxId?.replace(/\s/g, "").match(/^PT(\d{9})$/i)?.[1];

  return nif && isValidNif(nif) ? nif : null;
}

/** Uma mensalidade coberta por crédito não tem pagamento, logo não tem recibo. */
export function needsInvoiceReceipt(
  invoice: Pick<Stripe.Invoice, "status" | "amount_paid">
) {
  return invoice.status === "paid" && invoice.amount_paid > 0;
}

function toInvoiceDate(date: string) {
  return date.split("-").reverse().join("/");
}

const periodFormatter = new Intl.DateTimeFormat("pt-PT", {
  timeZone: "Europe/Lisbon",
  day: "2-digit",
  month: "2-digit",
  year: "numeric"
});

export function getInvoiceLine(invoice: Pick<Stripe.Invoice, "lines">) {
  const line = invoice.lines.data.findLast(({ amount }) => amount > 0);
  const price = line?.pricing?.price_details?.price;

  return {
    period: line?.period ?? null,
    priceId: typeof price === "string" ? price : (price?.id ?? null)
  };
}

export function buildInvoiceReceipt({
  invoice,
  planLabel,
  issueDate
}: {
  invoice: Stripe.Invoice;
  planLabel: string;
  /** Dia da emissão em Lisboa, no formato AAAA-MM-DD. */
  issueDate: string;
}): InvoiceReceiptRequest {
  if (invoice.currency !== "eur") {
    throw new Error(`Moeda não suportada nas faturas: ${invoice.currency}.`);
  }

  const customerId =
    typeof invoice.customer === "string"
      ? invoice.customer
      : invoice.customer?.id;
  if (!invoice.id || !customerId) {
    throw new Error("A fatura do Stripe não tem cliente associado.");
  }

  const address = invoice.customer_address;
  const { period } = getInvoiceLine(invoice);
  const date = toInvoiceDate(issueDate);
  const service =
    invoice.billing_reason === "subscription_update"
      ? `Mudança para o Plano ${planLabel}, valor proporcional`
      : `Plano ${planLabel}, mensalidade`;

  return {
    proprietary_uid: invoice.id,
    invoice: {
      date,
      due_date: date,
      reference: invoice.number ?? invoice.id,
      tax_exemption: TAX_EXEMPTION_CODE,
      client: {
        name: invoice.customer_name || invoice.customer_email || "Cliente",
        code: customerId,
        email: invoice.customer_email ?? undefined,
        address:
          [address?.line1, address?.line2].filter(Boolean).join(", ") ||
          undefined,
        city: address?.city ?? undefined,
        postal_code: address?.postal_code ?? undefined,
        country: address?.country === "PT" ? "Portugal" : undefined,
        fiscal_id: getInvoiceNif(invoice.customer_tax_ids) ?? undefined
      },
      items: [
        {
          name: `${TERRA.siteName} ${planLabel}`,
          description: period
            ? `${service} (${periodFormatter.format(period.start * 1000)} a ${periodFormatter.format(period.end * 1000)})`
            : service,
          // O recibo tem de ser igual ao valor recebido, já com créditos.
          unit_price: (invoice.amount_paid / 100).toFixed(2),
          quantity: "1",
          tax: { name: TAX_NAME }
        }
      ]
    }
  };
}
