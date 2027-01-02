import type { PaidBusinessPlan } from "@/lib/business-plan";
import { sendPlanActivatedEmail } from "@/lib/resend/sendPlanActivatedEmail";
import { sendOncePerBusiness } from "@/lib/resend/sendOncePerBusiness";
import { supabaseAdmin } from "@/lib/supabase/admin";

type SendPlanActivatedEmailOnceParams = {
  businessId: string;
  subscriptionId: string;
  plan: PaidBusinessPlan;
  currentPeriodEnd: string | null;
};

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

    const { email } = user;
    await sendOncePerBusiness({
      emailType: `plan_activated:${plan}:${subscriptionId}`,
      userId: business.user_id,
      businessId,
      email,
      send: () =>
        sendPlanActivatedEmail({
          email,
          businessName: business.name,
          businessSlug: business.slug,
          plan,
          currentPeriodEnd
        })
    });
  } catch (error) {
    console.error("Plano ativo, mas falhou o email de ativação:", error);
  }
}
