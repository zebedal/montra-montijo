import "server-only";

import { buildQuoteRequestConfirmationEmail } from "@/lib/emails/quote-request-confirmation";
import { sendReservedEmailOnce } from "@/lib/resend/sendReservedEmailOnce";
import { getSiteUrl } from "@/lib/site-url";
import { supabaseAdmin } from "@/lib/supabase/admin";

const EMAIL_TYPE_PREFIX = "quote_request_confirmation:";
const MAX_PER_DAY = 5;

type Params = {
  requestId: string;
  email: string;
  businessId: string;
  businessName: string;
  businessSlug: string;
  /** Quem pede pode não ter conta: o registo fica associado ao dono do negócio. */
  ownerUserId: string;
};

export async function sendQuoteRequestConfirmationEmailOnce({
  requestId,
  email,
  businessId,
  businessName,
  businessSlug,
  ownerUserId
}: Params) {
  // Evita que alguém use o formulário para encher a caixa de outra pessoa.
  const { count, error } = await supabaseAdmin
    .from("transactional_email_deliveries")
    .select("id", { count: "exact", head: true })
    .eq("recipient_email", email.trim().toLowerCase())
    .like("email_type", `${EMAIL_TYPE_PREFIX}%`)
    .gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
  if (error) throw error;
  if ((count ?? 0) >= MAX_PER_DAY) return;

  await sendReservedEmailOnce({
    emailType: `${EMAIL_TYPE_PREFIX}${requestId}`,
    userId: ownerUserId,
    businessId,
    to: email,
    message: buildQuoteRequestConfirmationEmail({
      businessName,
      businessUrl: `${getSiteUrl()}/negocio/${encodeURIComponent(businessSlug)}`
    })
  });
}
