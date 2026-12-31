import { NextResponse } from "next/server";

import { getSiteUrl } from "@/lib/site-url";
import { paymentMethodTypes } from "@/lib/stripe/paymentMethods";
import { stripe } from "@/lib/stripe/server";
import { hasActiveRenewal } from "@/lib/stripe/subscription-status";
import { UPDATE_PAYMENT_METHOD_FLOW } from "@/lib/stripe/updateSubscriptionPaymentMethod";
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
  if (!hasActiveRenewal(business)) {
    return NextResponse.json(
      { error: "Este negócio não tem uma subscrição com renovação ativa." },
      { status: 409 }
    );
  }

  try {
    const subscription = await stripe.subscriptions.retrieve(
      business.stripe_subscription_id
    );
    const origin = request.headers.get("origin") ?? getSiteUrl();

    // Só guarda o novo método: não há cobrança nesta página.
    const session = await stripe.checkout.sessions.create({
      mode: "setup",
      payment_method_types: paymentMethodTypes,
      customer:
        typeof subscription.customer === "string"
          ? subscription.customer
          : subscription.customer.id,
      metadata: {
        flow: UPDATE_PAYMENT_METHOD_FLOW,
        businessId: business.id,
        subscriptionId: subscription.id
      },
      success_url: `${origin}/area-cliente?payment_method=updated`,
      cancel_url: `${origin}/area-cliente`
    });
    if (!session.url) throw new Error("A sessão Stripe não devolveu um URL.");

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("Erro ao iniciar a troca do método de pagamento:", error);
    return NextResponse.json(
      { error: "Não foi possível abrir a página para trocar o pagamento." },
      { status: 500 }
    );
  }
}
