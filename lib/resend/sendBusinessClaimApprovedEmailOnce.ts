import "server-only";

import { sendBusinessClaimApprovedEmail } from "@/lib/resend/sendBusinessClaimApprovedEmail";
import { supabaseAdmin } from "@/lib/supabase/admin";

type Params = {
  claimId: string;
  claimantUserId: string;
  businessId: string;
  businessName: string;
  businessSlug: string;
  freeMonthEndsAt: string | null;
};

export async function sendBusinessClaimApprovedEmailOnce({
  claimId,
  claimantUserId,
  businessId,
  businessName,
  businessSlug,
  freeMonthEndsAt
}: Params) {
  // O pedido faz parte do tipo porque um negócio pode voltar a mudar de dono.
  const emailType = `business_claim_approved:${claimId}`;

  const { data: existingDelivery, error: deliveryError } = await supabaseAdmin
    .from("transactional_email_deliveries")
    .select("id")
    .eq("business_id", businessId)
    .eq("email_type", emailType)
    .maybeSingle();

  if (deliveryError) throw deliveryError;
  if (existingDelivery) return { sent: false, alreadySent: true };

  const { data: userData, error: userError } =
    await supabaseAdmin.auth.admin.getUserById(claimantUserId);

  if (userError) throw userError;

  const email = userData.user?.email;
  if (!email) throw new Error("O requerente não tem email.");

  await sendBusinessClaimApprovedEmail({
    email,
    businessId,
    businessName,
    businessSlug,
    freeMonthEndsAt
  });

  const { error: saveError } = await supabaseAdmin
    .from("transactional_email_deliveries")
    .insert({
      user_id: claimantUserId,
      business_id: businessId,
      email_type: emailType,
      recipient_email: email.trim().toLowerCase(),
      sent_at: new Date().toISOString()
    });

  if (saveError) throw saveError;

  return { sent: true, alreadySent: false };
}
