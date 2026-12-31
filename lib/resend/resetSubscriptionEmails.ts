import { supabaseAdmin } from "@/lib/supabase/admin";

type SubscriptionEmailType =
  | "subscription_cancellation_scheduled"
  | "subscription_cancelled";

/**
 * O registo de envio é único por negócio e tipo de email. Quando a renovação é
 * retomada ou começa uma subscrição nova, um cancelamento futuro é outro
 * acontecimento e volta a merecer aviso.
 */
export async function resetSubscriptionEmails(
  businessId: string,
  emailTypes: SubscriptionEmailType[]
) {
  const { error } = await supabaseAdmin
    .from("transactional_email_deliveries")
    .delete()
    .eq("business_id", businessId)
    .in("email_type", emailTypes);

  if (error) {
    console.error("Não foi possível repor os avisos de cancelamento:", error);
  }
}
