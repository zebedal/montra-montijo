import "server-only";

import type Stripe from "stripe";

import { getBusinessPlanLabel } from "@/lib/business-plan";
import {
  getInvoiceXpressApi,
  isInvoicingEnabled
} from "@/lib/invoicexpress/client";
import {
  buildInvoiceReceipt,
  getInvoiceLine,
  getInvoiceNif,
  needsInvoiceReceipt
} from "@/lib/invoicexpress/invoice-receipt";
import { issueInvoiceReceipt } from "@/lib/invoicexpress/issueInvoiceReceipt";
import { getLisbonDate } from "@/lib/lisbon-date";
import { sendInvoiceFailedNotificationEmail } from "@/lib/resend/sendInvoiceFailedNotificationEmail";
import { getBusinessPlanFromPriceId } from "@/lib/stripe/businessPlanPrices";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UNIQUE_VIOLATION = "23505";
const CLAIM_TIMEOUT_MS = 5 * 60 * 1000;
const COLUMNS = "document_id, issued_at, emailed_at, failure_notified_at";

/**
 * Emite a fatura-recibo de uma mensalidade paga. Se falhar, lança um erro para o
 * Stripe repetir o aviso, e a tentativa seguinte retoma onde esta parou.
 */
export async function issueInvoiceReceiptOnce(invoice: Stripe.Invoice) {
  if (!isInvoicingEnabled()) return;

  const api = getInvoiceXpressApi();
  if (!api) throw new Error("Faltam os dados da conta do InvoiceXpress.");
  if (!invoice.id || !needsInvoiceReceipt(invoice)) return;

  const row = await claimInvoice(invoice.id);
  if (!row) return;

  const table = () => supabaseAdmin.from("customer_invoices");

  try {
    if (!getInvoiceNif(invoice.customer_tax_ids)) {
      console.warn("Fatura-recibo sem NIF válido do cliente:", invoice.id);
    }

    const plan = getBusinessPlanFromPriceId(getInvoiceLine(invoice).priceId);
    if (!plan) throw new Error("O preço pago não corresponde a nenhum plano.");

    await issueInvoiceReceipt({
      api,
      request: buildInvoiceReceipt({
        invoice,
        planLabel: getBusinessPlanLabel(plan),
        issueDate: getLisbonDate()
      }),
      progress: {
        documentId: row.document_id,
        issued: Boolean(row.issued_at),
        emailed: Boolean(row.emailed_at)
      },
      async saveProgress({ documentId, issued, emailed }) {
        const now = new Date().toISOString();
        const { error } = await table()
          .update({
            ...(documentId ? { document_id: documentId } : {}),
            ...(issued ? { issued_at: now } : {}),
            ...(emailed ? { emailed_at: now } : {})
          })
          .eq("stripe_invoice_id", invoice.id!);
        if (error) throw error;
      }
    });

    const { error } = await table()
      .update({ completed_at: new Date().toISOString(), last_error: null })
      .eq("stripe_invoice_id", invoice.id);
    if (error) throw error;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro desconhecido";
    let notified = Boolean(row.failure_notified_at);

    if (!notified) {
      try {
        await sendInvoiceFailedNotificationEmail({
          invoiceNumber: invoice.number ?? invoice.id,
          customerName: invoice.customer_name ?? "Sem nome",
          amount: invoice.amount_paid / 100,
          reason: message
        });
        notified = true;
      } catch (emailError) {
        console.error("Falhou o aviso da fatura por emitir:", emailError);
      }
    }

    await table()
      .update({
        claimed_at: null,
        last_error: message,
        ...(notified && !row.failure_notified_at
          ? { failure_notified_at: new Date().toISOString() }
          : {})
      })
      .eq("stripe_invoice_id", invoice.id);

    throw error;
  }
}

/** Só um pedido de cada vez trata da mesma fatura. Devolve null se já está feita. */
async function claimInvoice(stripeInvoiceId: string) {
  const claimedAt = new Date().toISOString();
  const { data: created, error: insertError } = await supabaseAdmin
    .from("customer_invoices")
    .insert({ stripe_invoice_id: stripeInvoiceId, claimed_at: claimedAt })
    .select(COLUMNS)
    .single();
  if (!insertError) return created;
  if (insertError.code !== UNIQUE_VIOLATION) throw insertError;

  const { data: existing, error: readError } = await supabaseAdmin
    .from("customer_invoices")
    .select("completed_at")
    .eq("stripe_invoice_id", stripeInvoiceId)
    .single();
  if (readError) throw readError;
  if (existing.completed_at) return null;

  const staleBefore = new Date(Date.now() - CLAIM_TIMEOUT_MS).toISOString();
  const { data: claimed, error: claimError } = await supabaseAdmin
    .from("customer_invoices")
    .update({ claimed_at: claimedAt })
    .eq("stripe_invoice_id", stripeInvoiceId)
    .is("completed_at", null)
    .or(`claimed_at.is.null,claimed_at.lt.${staleBefore}`)
    .select(COLUMNS)
    .maybeSingle();
  if (claimError) throw claimError;
  if (!claimed) throw new Error("Esta fatura já está a ser emitida.");

  return claimed;
}
