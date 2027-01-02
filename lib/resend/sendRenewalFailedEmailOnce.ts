import type { PaidBusinessPlan } from "@/lib/business-plan";
import { sendRenewalFailedEmail } from "@/lib/resend/sendRenewalFailedEmail";
import { sendOncePerBusiness } from "@/lib/resend/sendOncePerBusiness";
import { supabaseAdmin } from "@/lib/supabase/admin";

type SendRenewalFailedEmailOnceParams = {
  businessId: string;
  subscriptionId: string;
  plan: PaidBusinessPlan;
  currentPeriodEnd: number;
};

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

    const { email } = user;
    await sendOncePerBusiness({
      emailType: `renewal_failed:${subscriptionId}:${currentPeriodEnd}`,
      userId: business.user_id,
      businessId,
      email,
      send: () =>
        sendRenewalFailedEmail({
          email,
          businessName: business.name,
          plan
        })
    });
  } catch (error) {
    console.error("Mensalidade em falta, mas falhou o aviso por email:", error);
  }
}
