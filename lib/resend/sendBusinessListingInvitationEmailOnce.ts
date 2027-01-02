import "server-only";

import { canReceiveFreeMonth } from "@/lib/free-month";
import { sendBusinessListingInvitationEmail } from "@/lib/resend/sendBusinessListingInvitationEmail";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendOncePerBusiness } from "@/lib/resend/sendOncePerBusiness";

type Params = {
  userId: string;
  businessId: string;
  email: string;
  businessName: string;
  businessSlug: string;
};

const EMAIL_TYPE = "business_listing_invitation";

export async function sendBusinessListingInvitationEmailOnce({
  userId,
  businessId,
  email,
  businessName,
  businessSlug
}: Params) {
  const { data: business, error: businessError } = await supabaseAdmin
    .from("businesses")
    .select(
      "street, number, city, plan, stripe_subscription_id, subscription_status, categories(name)"
    )
    .eq("id", businessId)
    .maybeSingle<{
      street: string | null;
      number: string | null;
      city: string | null;
      plan: string;
      stripe_subscription_id: string | null;
      subscription_status: string | null;
      categories: { name: string } | null;
    }>();

  if (businessError) throw businessError;

  const address = [business?.street, business?.number, business?.city]
    .filter(Boolean)
    .join(", ");

  return sendOncePerBusiness({
    emailType: EMAIL_TYPE,
    userId,
    businessId,
    email,
    send: () =>
      sendBusinessListingInvitationEmail({
        email,
        businessId,
        businessName,
        businessSlug,
        businessDetails: [business?.categories?.name, address]
          .filter(Boolean)
          .join(" · "),
        offersFreeMonth: Boolean(business && canReceiveFreeMonth(business))
      })
  });
}
