import { NextResponse } from "next/server";
import type Stripe from "stripe";

import { requireAdmin } from "@/lib/auth/requireAdmin";
import { getInvoiceXpressApi } from "@/lib/invoicexpress/client";
import { buildInvoiceReceipt } from "@/lib/invoicexpress/invoice-receipt";
import { checkInvoicing } from "@/lib/invoicexpress/issueInvoiceReceipt";
import { getLisbonDate } from "@/lib/lisbon-date";
import { TERRA } from "@/lib/terra";

/** Pagamento fictício, sem NIF nem email, para o rascunho de teste. */
function getSampleInvoice() {
  return {
    id: `teste-${crypto.randomUUID()}`,
    number: "TESTE",
    currency: "eur",
    amount_paid: 499,
    billing_reason: "subscription_create",
    customer: "teste-montra",
    customer_name: `Teste da ${TERRA.siteName}`,
    customer_email: null,
    customer_address: null,
    customer_tax_ids: [],
    lines: { data: [] }
  } as unknown as Stripe.Invoice;
}

export async function POST() {
  const admin = await requireAdmin();
  if (!admin.authorized) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }

  const api = getInvoiceXpressApi();
  if (!api) {
    return NextResponse.json(
      { error: "Faltam os dados da conta do InvoiceXpress na Vercel." },
      { status: 409 }
    );
  }

  try {
    const result = await checkInvoicing(
      api,
      buildInvoiceReceipt({
        invoice: getSampleInvoice(),
        planLabel: "Destaque",
        issueDate: getLisbonDate()
      })
    );
    return NextResponse.json(result);
  } catch (error) {
    console.error("O teste da faturação falhou:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "O teste falhou." },
      { status: 502 }
    );
  }
}
