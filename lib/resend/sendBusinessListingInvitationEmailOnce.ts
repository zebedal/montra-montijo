import "server-only";

import { canReceiveFreeMonth } from "@/lib/free-month";
import { sendBusinessListingInvitationEmail } from "@/lib/resend/sendBusinessListingInvitationEmail";
import { supabaseAdmin } from "@/lib/supabase/admin";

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
  const { data: existingDelivery, error: deliveryError } = await supabaseAdmin
    .from("transactional_email_deliveries")
    .select("id, sent_at")
    .eq("business_id", businessId)
    .eq("email_type", EMAIL_TYPE)
    .maybeSingle();

  if (deliveryError) throw deliveryError;

  if (existingDelivery?.sent_at) {
    return { sent: false, alreadySent: true };
  }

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

  await sendBusinessListingInvitationEmail({
    email,
    businessId,
    businessName,
    businessSlug,
    businessDetails: [business?.categories?.name, address]
      .filter(Boolean)
      .join(" · "),
    offersFreeMonth: Boolean(business && canReceiveFreeMonth(business))
  });

  const delivery = {
    user_id: userId,
    business_id: businessId,
    email_type: EMAIL_TYPE,
    recipient_email: email.trim().toLowerCase(),
    sent_at: new Date().toISOString()
  };

  const { error: saveError } = existingDelivery
    ? await supabaseAdmin
        .from("transactional_email_deliveries")
        .update(delivery)
        .eq("id", existingDelivery.id)
    : await supabaseAdmin
        .from("transactional_email_deliveries")
        .insert(delivery);

  if (saveError) throw saveError;

  return { sent: true, alreadySent: false };
}
