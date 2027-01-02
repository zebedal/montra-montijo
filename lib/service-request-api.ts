import { NextResponse } from "next/server";

import { areServiceRequestsEnabled } from "@/lib/service-request";
import { isFromApp, isSameOrigin } from "@/lib/service-request-access";

export function requestResponse(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" }
  });
}

/** Igual para um código errado, fora de prazo ou de outra pessoa. */
export function requestNotFound() {
  return requestResponse({ error: "Não encontrámos este pedido." }, 404);
}

/**
 * Protege todas as rotas dos pedidos: escondidas no site público, só aceitam
 * chamadas feitas pelo próprio site ou pela app e nunca mostram o erro por dentro.
 */
export function protectRequestRoute(
  handler: (request: Request) => Promise<NextResponse>
) {
  return async (request: Request) => {
    if (!areServiceRequestsEnabled()) return requestNotFound();
    if (!isSameOrigin(request.headers) && !isFromApp(request.headers)) {
      return requestResponse({ error: "Pedido não autorizado." }, 403);
    }
    try {
      return await handler(request);
    } catch (error) {
      console.error(
        "Erro nos pedidos de serviço:",
        error instanceof Error ? error.message : "desconhecido"
      );
      return requestResponse(
        { error: "Não foi possível concluir. Tente outra vez." },
        500
      );
    }
  };
}
