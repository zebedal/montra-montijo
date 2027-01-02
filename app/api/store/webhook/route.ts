import { createHash, timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";

import { isStoreConfigured } from "@/lib/store/getStoreSubscriptions";
import { getNotifiedBusinessIds } from "@/lib/store/store-subscription";
import { syncStoreSubscription } from "@/lib/store/syncStoreSubscription";

const digest = (value: string) => createHash("sha256").update(value).digest();

/**
 * Avisos do RevenueCat sobre as compras feitas na app. O aviso só diz de que
 * negócio se trata: o estado da compra pede-se sempre ao RevenueCat.
 */
export async function POST(request: Request) {
  const secret = process.env.REVENUECAT_WEBHOOK_SECRET;

  if (!secret || !isStoreConfigured()) {
    return NextResponse.json({ error: "Não configurado." }, { status: 503 });
  }

  const received = request.headers.get("authorization") ?? "";
  if (!timingSafeEqual(digest(received), digest(secret))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    event?: Record<string, unknown>;
  } | null;

  if (!body?.event) {
    return NextResponse.json({ error: "Aviso inválido." }, { status: 400 });
  }

  try {
    for (const businessId of getNotifiedBusinessIds(body.event)) {
      await syncStoreSubscription(businessId);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Erro ao processar um aviso das lojas:", {
      eventType: body.event.type,
      eventId: body.event.id,
      error
    });
    return NextResponse.json(
      { error: "Não foi possível processar o aviso." },
      { status: 500 }
    );
  }
}
