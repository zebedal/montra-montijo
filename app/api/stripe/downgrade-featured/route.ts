import { NextResponse } from "next/server";

import { resetPlanActivatedEmails } from "@/lib/resend/resetSubscriptionEmails";
import { sendPlanActivatedEmailOnce } from "@/lib/resend/sendPlanActivatedEmailOnce";
import { getBusinessPlanPrice } from "@/lib/stripe/businessPlanPrices";
import { stripe } from "@/lib/stripe/server";
import { canDowngradeToFeatured } from "@/lib/stripe/subscription-status";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const { businessId } = (await request.json()) as { businessId?: string };
  if (!businessId) {
    return NextResponse.json({ error: "Negócio inválido." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const { data: business } = await supabaseAdmin
    .from("businesses")
    .select(
      "id, plan, stripe_subscription_id, subscription_status, cancel_at_period_end"
    )
    .eq("id", businessId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!business) {
    return NextResponse.json(
      { error: "Negócio não encontrado." },
      { status: 404 }
    );
  }
  if (!canDowngradeToFeatured(business)) {
    return NextResponse.json(
      {
        error:
          "Só pode passar para o Destaque com o plano Premium ativo e os pagamentos em dia."
      },
      { status: 409 }
    );
  }

  try {
    const subscription = await stripe.subscriptions.retrieve(
      business.stripe_subscription_id
    );
    const item = subscription.items.data[0];
    if (!item) throw new Error("A subscrição não tem um item associado.");

    // O que já foi pago a mais fica em crédito e desconta nas próximas faturas.
    const updated = await stripe.subscriptions.update(subscription.id, {
      items: [{ id: item.id, price: getBusinessPlanPrice("featured") }],
      proration_behavior: "create_prorations",
      metadata: {
        ...subscription.metadata,
        businessId: business.id,
        userId: user.id,
        plan: "featured"
      }
    });

    const periodEnd = updated.items.data[0]?.current_period_end;
    const currentPeriodEnd = periodEnd
      ? new Date(periodEnd * 1000).toISOString()
      : null;
    const { error } = await supabaseAdmin
      .from("businesses")
      .update({
        plan: "featured",
        subscription_status: updated.status,
        cancel_at_period_end: updated.cancel_at_period_end,
        current_period_end: currentPeriodEnd
      })
      .eq("id", business.id);
    if (error) throw error;

    await resetPlanActivatedEmails(business.id, updated.id);
    await sendPlanActivatedEmailOnce({
      businessId: business.id,
      subscriptionId: updated.id,
      plan: "featured",
      currentPeriodEnd
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erro ao passar para o Destaque:", error);
    return NextResponse.json(
      { error: "Não foi possível passar para o plano Destaque." },
      { status: 500 }
    );
  }
}
