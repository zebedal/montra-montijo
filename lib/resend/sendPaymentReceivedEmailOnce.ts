import "server-only";

import type Stripe from "stripe";

import { getBusinessPlanLabel } from "@/lib/business-plan";
import {
  buildPaymentReceivedEmail,
  shouldNotifyPayment
} from "@/lib/emails/payment-received";
import { isInvoicingEnabled } from "@/lib/invoicexpress/client";
import { getInvoiceLine } from "@/lib/invoicexpress/invoice-receipt";
import { MONTRA_EMAIL } from "@/lib/montra-email";
import { resend } from "@/lib/resend/server";
import { getBusinessPlanFromPriceId } from "@/lib/stripe/businessPlanPrices";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Avisa a Montra de que entrou um pagamento. No primeiro pagamento o negócio
 * pode ainda não existir, por isso o registo fica na conta da Montra, sem
 * negócio. Se falhar, lança um erro para o Stripe repetir o aviso.
 */
export async function sendPaymentReceivedEmailOnce(invoice: Stripe.Invoice) {
  const invoicingEnabled = isInvoicingEnabled();
  if (!invoice.id || !shouldNotifyPayment(invoice, invoicingEnabled)) return;

  const adminUserId = process.env.ADMIN_USER_ID;
  if (!adminUserId) throw new Error("Falta a variável ADMIN_USER_ID.");

  const emailType = `payment_received:${invoice.id}`;
  const { data: sent, error: readError } = await supabaseAdmin
    .from("transactional_email_deliveries")
    .select("id")
    .eq("email_type", emailType)
    .limit(1);
  if (readError) throw readError;
  if (sent.length > 0) return;

  const plan = getBusinessPlanFromPriceId(getInvoiceLine(invoice).priceId);

  // Sem negócio, a tabela não impede dois envios ao mesmo tempo: a chave impede.
  const { error: sendError } = await resend.emails.send(
    {
      from: "Montra Montijo <geral@montramontijo.pt>",
      to: MONTRA_EMAIL,
      ...buildPaymentReceivedEmail({
        invoice,
        planLabel: plan ? getBusinessPlanLabel(plan) : "desconhecido",
        invoicingEnabled
      })
    },
    { idempotencyKey: `payment_received/${invoice.id}` }
  );
  if (sendError) {
    throw new Error(`Erro ao avisar do pagamento: ${sendError.message}`);
  }

  const { error: saveError } = await supabaseAdmin
    .from("transactional_email_deliveries")
    .insert({
      user_id: adminUserId,
      email_type: emailType,
      recipient_email: MONTRA_EMAIL,
      sent_at: new Date().toISOString()
    });
  if (saveError) throw saveError;
}
