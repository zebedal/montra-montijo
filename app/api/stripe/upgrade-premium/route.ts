import { NextResponse } from "next/server";
import Stripe from "stripe";

import { createClient } from "@/lib/supabase/server";
import { stripe } from "@/lib/stripe/server";
import { resetPlanActivatedEmails } from "@/lib/resend/resetSubscriptionEmails";
import { sendPlanActivatedEmailOnce } from "@/lib/resend/sendPlanActivatedEmailOnce";
import { canUpgradeToPremium } from "@/lib/stripe/subscription-status";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getBusinessPlanPrice } from "@/lib/stripe/businessPlanPrices";

export async function POST(request: Request) {
  const { businessId } = (await request.json()) as { businessId?: string };
  if (!businessId) return NextResponse.json({ error: "Negócio inválido." }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const { data: business } = await supabaseAdmin
    .from("businesses")
    .select("id, plan, stripe_subscription_id, cancel_at_period_end")
    .eq("id", businessId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!business) return NextResponse.json({ error: "Negócio não encontrado." }, { status: 404 });
  // A página aberta pode ser anterior ao cancelamento e ainda mostrar o botão.
  if (!canUpgradeToPremium(business)) {
    return NextResponse.json(
      {
        error:
          "Só pode passar para o Premium com o Plano Destaque ativo e a renovação ligada. Atualize a página para ver o estado do seu plano."
      },
      { status: 409 }
    );
  }

  const price = getBusinessPlanPrice("premium");

  try {
    const subscription = await stripe.subscriptions.retrieve(business.stripe_subscription_id);
    const item = subscription.items.data[0];
    if (!item) throw new Error("A subscrição não tem um item associado.");

    const updated = await stripe.subscriptions.update(subscription.id, {
      items: [{ id: item.id, price }],
      proration_behavior: "always_invoice",
      payment_behavior: "error_if_incomplete",
      metadata: { ...subscription.metadata, businessId: business.id, userId: user.id, plan: "premium" }
    });

    const periodEnd = updated.items.data[0]?.current_period_end;
    const currentPeriodEnd = periodEnd ? new Date(periodEnd * 1000).toISOString() : null;
    const { error } = await supabaseAdmin.from("businesses").update({
      plan: "premium",
      subscription_status: updated.status,
      cancel_at_period_end: updated.cancel_at_period_end,
      current_period_end: currentPeriodEnd
    }).eq("id", business.id);
    if (error) throw error;

    await resetPlanActivatedEmails(business.id, updated.id);
    await sendPlanActivatedEmailOnce({
      businessId: business.id,
      subscriptionId: updated.id,
      plan: "premium",
      currentPeriodEnd
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erro ao atualizar para Premium:", error);
    if (error instanceof Stripe.errors.StripeCardError) {
      return NextResponse.json(
        {
          error:
            "O pagamento foi recusado e o plano não mudou. Troque o método de pagamento e tente outra vez."
        },
        { status: 402 }
      );
    }
    return NextResponse.json({ error: "Não foi possível concluir a mudança para o Premium." }, { status: 500 });
  }
}
