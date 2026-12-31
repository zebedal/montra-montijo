import type { PaidBusinessPlan } from "@/lib/business-plan";
import { sendPlanActivatedEmail } from "@/lib/resend/sendPlanActivatedEmail";
import { supabaseAdmin } from "@/lib/supabase/admin";

type SendPlanActivatedEmailOnceParams = {
  businessId: string;
  subscriptionId: string;
  plan: PaidBusinessPlan;
  currentPeriodEnd: string | null;
};

const UNIQUE_VIOLATION = "23505";

/**
 * O aviso do Stripe e a página de confirmação podem chegar ao mesmo tempo, por
 * isso o envio é reservado antes de o email sair. O registo é por subscrição e
 * plano: uma adesão futura volta a ser confirmada.
 *
 * O plano já está pago e ativo, por isso uma falha aqui fica só registada.
 */
export async function sendPlanActivatedEmailOnce({
  businessId,
  subscriptionId,
  plan,
  currentPeriodEnd
}: SendPlanActivatedEmailOnceParams) {
  try {
    const { data: business, error: businessError } = await supabaseAdmin
      .from("businesses")
      .select("user_id, name, slug")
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
        email_type: `plan_activated:${plan}:${subscriptionId}`,
        recipient_email: user.email
      })
      .select("id")
      .single();
    if (claimError?.code === UNIQUE_VIOLATION) return;
    if (claimError) throw claimError;

    try {
      await sendPlanActivatedEmail({
        email: user.email,
        businessName: business.name,
        businessSlug: business.slug,
        plan,
        currentPeriodEnd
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
    console.error("Plano ativo, mas falhou o email de ativação:", error);
  }
}
