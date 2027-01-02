import { NextResponse } from "next/server";

import type { PaidBusinessPlan } from "@/lib/business-plan";
import { isInFreeMonth } from "@/lib/free-month";
import { assignStoreProduct } from "@/lib/store/assignStoreProduct";
import {
  areStorePurchasesOpen,
  getStoreSubscriptions,
  isStoreConfigured,
  isTestStore
} from "@/lib/store/getStoreSubscriptions";
import {
  getStoreProduct,
  getStoreProductName
} from "@/lib/store/store-subscription";
import { syncStoreSubscriptions } from "@/lib/store/syncStoreSubscription";
import { canStartSubscription } from "@/lib/stripe/subscription-status";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createRequestClient } from "@/lib/supabase/request";

type Refusal = "closed" | "not_visible" | "already_paid" | "limit";

const refuse = (reason: Refusal) =>
  NextResponse.json({ canBuy: false, reason });

/**
 * A app pergunta antes de abrir o pagamento da loja, para ninguém pagar duas
 * vezes, e com `buy` fica a saber que produto comprar. Depois de pagar, volta a
 * perguntar: a resposta confirma a compra sem esperar pelo aviso do RevenueCat.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      businessId?: unknown;
      buy?: unknown;
      plan?: unknown;
    } | null;
    const plan: PaidBusinessPlan =
      body?.plan === "premium" ? "premium" : "featured";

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

    if (isStoreConfigured()) {
      // Se o RevenueCat não responder, vale o último estado que se guardou.
      await syncStoreSubscriptions(user.id).catch((error) =>
        console.error("Não foi possível confirmar as compras na loja:", error)
      );
    }

    const { data: business, error } = await supabaseAdmin
      .from("businesses")
      .select(
        "id, plan, is_visible, stripe_subscription_id, subscription_status, current_period_end"
      )
      .eq("id", body.businessId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw error;

    if (!business) {
      return NextResponse.json(
        { error: "Negócio não encontrado." },
        { status: 404 }
      );
    }

    const purchase = (await getStoreSubscriptions([business.id])).get(
      business.id
    );
    if (purchase && purchase.status !== "canceled") {
      const current = getStoreProduct(purchase.product_id).plan;
      const canUpgrade =
        current === "featured" &&
        purchase.status === "active" &&
        areStorePurchasesOpen();
      const details = {
        store: purchase.store,
        plan: current,
        name: getStoreProductName(purchase.product_id),
        status: purchase.status,
        cancelAtPeriodEnd: purchase.cancel_at_period_end,
        canUpgrade
      };

      // A loja troca uma subscrição pela outra: ninguém paga as duas.
      if (canUpgrade && plan === "premium" && body.buy === true) {
        return NextResponse.json({
          canBuy: true,
          productId: await assignStoreProduct(user.id, business.id, plan),
          replaces: purchase.product_id,
          freeMonthEndsAt: null,
          purchase: details
        });
      }
      return NextResponse.json({
        canBuy: false,
        reason: "already_paid",
        purchase: details
      });
    }

    if (!areStorePurchasesOpen()) return refuse("closed");
    if (!canStartSubscription(business)) return refuse("already_paid");
    if (!business.is_visible && !isTestStore()) return refuse("not_visible");

    // Só se guarda um produto quando a pessoa vai mesmo pagar.
    let productId: string | null = null;
    if (body.buy === true) {
      productId = await assignStoreProduct(user.id, business.id, plan);
      if (!productId) return refuse("limit");
    }

    return NextResponse.json({
      canBuy: true,
      ...(productId && { productId }),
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
