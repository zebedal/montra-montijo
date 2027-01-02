import { getReceivedRequests } from "@/lib/queries/service-requests";
import {
  protectRequestRoute,
  requestResponse
} from "@/lib/service-request-api";
import { createRequestClient } from "@/lib/supabase/request";

/** Os pedidos recebidos pelos negócios da conta, para a app. Sem contactos. */
export const POST = protectRequestRoute(async (request) => {
  const supabase = await createRequestClient(request);
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    return requestResponse({ error: "Inicie sessão para continuar." }, 401);
  }
  return requestResponse({ requests: await getReceivedRequests(data.user.id) });
});
