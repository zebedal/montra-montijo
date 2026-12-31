import type { PaidBusinessPlan } from "@/lib/business-plan";
import { sendRenewalFailedEmail } from "@/lib/resend/sendRenewalFailedEmail";
import { supabaseAdmin } from "@/lib/supabase/admin";

type SendRenewalFailedEmailOnceParams = {
  businessId: string;
  subscriptionId: string;
  plan: PaidBusinessPlan;
  currentPeriodEnd: number;
};

const UNIQUE_VIOLATION = "23505";

/**
 * O Stripe avisa a cada nova tentativa de cobrança. O registo é por subscrição
 * e período, por isso sai um só email por cada mensalidade em falta.
 */
export async function sendRenewalFailedEmailOnce({
  businessId,
  subscriptionId,
  plan,
  currentPeriodEnd
}: SendRenewalFailedEmailOnceParams) {
  try {
    const { data: business, error: businessError } = await supabaseAdmin
      .from("businesses")
      .select("user_id, name")
      .eq("id", businessId)
      .single();
    if (businessError) throw businessError;

    const {
      data: { user },
      error: userError
    } = await supabaseAdmin.auth.admin.getUserById(business.user_id);
    if (userError) throw userError;
    if (!user?.email) throw new Error("O utilizador não tem email associado.");

    const { data: delivery, error: claimError } = await supabaseAdmin
      .from("transactional_email_deliveries")
      .insert({
        user_id: business.user_id,
        business_id: businessId,
        email_type: `renewal_failed:${subscriptionId}:${currentPeriodEnd}`,
        recipient_email: user.email
      })
      .select("id")
      .single();
    if (claimError?.code === UNIQUE_VIOLATION) return;
    if (claimError) throw claimError;

    try {
      await sendRenewalFailedEmail({
        email: user.email,
        businessName: business.name,
        plan
      });
    } catch (sendError) {
      await supabaseAdmin
        .from("transactional_email_deliveries")
        .delete()
        .eq("id", delivery.id);
      throw sendError;
    }

    const { error: updateError } = await supabaseAdmin
      .from("transactional_email_deliveries")
      .update({ sent_at: new Date().toISOString() })
      .eq("id", delivery.id);
    if (updateError) throw updateError;
  } catch (error) {
    console.error("Mensalidade em falta, mas falhou o aviso por email:", error);
  }
}
