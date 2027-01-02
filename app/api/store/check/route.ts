import { NextResponse } from "next/server";

import { isInFreeMonth } from "@/lib/free-month";
import {
  areStorePurchasesOpen,
  getStoreSubscriptions
} from "@/lib/store/getStoreSubscriptions";
import { canStartSubscription } from "@/lib/stripe/subscription-status";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createRequestClient } from "@/lib/supabase/request";

type Refusal = "closed" | "not_visible" | "already_paid" | "other_business";

const refuse = (reason: Refusal) =>
  NextResponse.json({ canBuy: false, reason });

/** A app pergunta antes de abrir o pagamento da loja, para ninguém pagar duas vezes. */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      businessId?: unknown;
    } | null;

    if (typeof body?.businessId !== "string") {
      return NextResponse.json({ error: "Negócio inválido." }, { status: 400 });
    }

    const supabase = await createRequestClient(request);
    const {
      data: { user },
      error: userError
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const { data: businesses, error } = await supabaseAdmin
      .from("businesses")
      .select(
        "id, plan, is_visible, stripe_subscription_id, subscription_status, current_period_end"
      )
      .eq("user_id", user.id);
    if (error) throw error;

    const business = businesses.find(({ id }) => id === body.businessId);
    if (!business) {
      return NextResponse.json(
        { error: "Negócio não encontrado." },
        { status: 404 }
      );
    }

    if (!areStorePurchasesOpen()) return refuse("closed");
    if (!canStartSubscription(business)) return refuse("already_paid");
    if (!business.is_visible) return refuse("not_visible");

    // Cada conta da Apple só tem uma subscrição ativa do mesmo produto.
    const purchases = await getStoreSubscriptions(
      businesses.map(({ id }) => id)
    );
    for (const [id, { status }] of purchases) {
      if (status === "canceled") continue;
      return refuse(id === business.id ? "already_paid" : "other_business");
    }

    return NextResponse.json({
      canBuy: true,
      freeMonthEndsAt: isInFreeMonth(business)
        ? business.current_period_end
        : null
    });
  } catch (error) {
    console.error("Erro ao confirmar se o negócio pode comprar:", error);
    return NextResponse.json(
      { error: "Não foi possível confirmar o plano. Tente outra vez." },
      { status: 500 }
    );
  }
}
