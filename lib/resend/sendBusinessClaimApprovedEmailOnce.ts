import "server-only";

import { sendBusinessClaimApprovedEmail } from "@/lib/resend/sendBusinessClaimApprovedEmail";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendOncePerBusiness } from "@/lib/resend/sendOncePerBusiness";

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
  const { data: userData, error: userError } =
    await supabaseAdmin.auth.admin.getUserById(claimantUserId);

  if (userError) throw userError;

  const email = userData.user?.email;
  if (!email) throw new Error("O requerente não tem email.");

  // O pedido faz parte do tipo porque um negócio pode voltar a mudar de dono.
  const emailType = `business_claim_approved:${claimId}`;

  return sendOncePerBusiness({
    emailType,
    userId: claimantUserId,
    businessId,
    email,
    send: () =>
      sendBusinessClaimApprovedEmail({
        email,
        businessId,
        businessName,
        businessSlug,
        freeMonthEndsAt
      })
  });
}
