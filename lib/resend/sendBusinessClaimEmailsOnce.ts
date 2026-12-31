import "server-only";

import {
  buildClaimReceivedEmail,
  buildClaimRejectedEmail
} from "@/lib/emails/business-claim";
import { sendReservedEmailOnce } from "@/lib/resend/sendReservedEmailOnce";
import { getSiteUrl } from "@/lib/site-url";
import { supabaseAdmin } from "@/lib/supabase/admin";

type ClaimParams = {
  claimId: string;
  claimantUserId: string;
  businessId: string;
  businessName: string;
};

function getClaimsUrl() {
  return `${getSiteUrl()}/area-cliente/reivindicacoes`;
}

export async function sendBusinessClaimReceivedEmailOnce({
  claimId,
  claimantUserId,
  businessId,
  businessName,
  email
}: ClaimParams & { email: string }) {
  await sendReservedEmailOnce({
    emailType: `business_claim_received:${claimId}`,
    userId: claimantUserId,
    businessId,
    to: email,
    message: buildClaimReceivedEmail({
      businessName,
      claimsUrl: getClaimsUrl()
    })
  });
}

export async function sendBusinessClaimRejectedEmailOnce({
  claimId,
  claimantUserId,
  businessId,
  businessName,
  reason
}: ClaimParams & { reason: string }) {
  const { data, error } =
    await supabaseAdmin.auth.admin.getUserById(claimantUserId);
  if (error) throw error;
  if (!data.user?.email) throw new Error("O requerente não tem email.");

  await sendReservedEmailOnce({
    emailType: `business_claim_rejected:${claimId}`,
    userId: claimantUserId,
    businessId,
    to: data.user.email,
    message: buildClaimRejectedEmail({
      businessName,
      claimsUrl: getClaimsUrl(),
      reason
    })
  });
}
