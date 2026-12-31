import { getRequestBusinesses } from "@/lib/queries/request-businesses";
import { createServiceRequest } from "@/lib/queries/service-requests";
import {
  getRequestService,
  isServiceRequestPreviewEnabled
} from "@/lib/service-request";
import {
  createAccessToken,
  getPhotoData,
  getRequestErrors,
  hashAddress,
  newRequestSchema,
  readJsonBody
} from "@/lib/service-request-access";
import {
  protectRequestRoute,
  requestResponse
} from "@/lib/service-request-api";
import {
  getRecipientOptions,
  isServiceOpen
} from "@/lib/service-request-routing";

const MAX_BYTES = 1_600_000;

export const POST = protectRequestRoute(async (request) => {
  const parsed = newRequestSchema.safeParse(
    await readJsonBody(request, MAX_BYTES)
  );
  if (!parsed.success) {
    return requestResponse({ error: "Verifique os dados do pedido." }, 400);
  }

  const { draft, excluded, includesUnowned, website } = parsed.data;
  // Um robô recebe uma resposta normal, para não perceber que foi apanhado.
  if (website) return requestResponse({ token: createAccessToken() });

  const [firstError] = Object.values(getRequestErrors(draft));
  if (firstError) return requestResponse({ error: firstError }, 400);
  if (getPhotoData(draft.photo) === undefined) {
    return requestResponse({ error: "Escolha outra fotografia." }, 400);
  }

  // Quem recebe é decidido aqui, e não pelo que o browser enviou.
  const isTest = isServiceRequestPreviewEnabled();
  const service = getRequestService(draft.service)!;
  const businesses = (await getRequestBusinesses([service]))?.[service.slug];
  if (!businesses) {
    return requestResponse(
      { error: "Não foi possível concluir. Tente outra vez." },
      503
    );
  }
  const canUseUnowned = isTest && includesUnowned;
  const recipients = getRecipientOptions(businesses, canUseUnowned).filter(
    ({ id }) => !excluded.includes(id)
  );
  if (
    recipients.length === 0 ||
    !(canUseUnowned || isServiceOpen(businesses))
  ) {
    return requestResponse(
      { error: "Nenhum negócio pode receber este pedido." },
      409
    );
  }

  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("Falta a chave do servidor");
  const created = await createServiceRequest(
    draft,
    recipients.map(({ id }) => id),
    hashAddress(request.headers, secret)
  );
  if (!created) {
    return requestResponse(
      { error: "Já recebemos vários pedidos seus. Tente mais tarde." },
      429
    );
  }

  // No lançamento, é aqui que seguem os emails, cada um com o seu código.
  return requestResponse({
    token: created.token,
    // Sem emails na versão de teste, é a única forma de abrir o outro lado.
    ...(isTest ? { testBusinessToken: created.businessTokens[0] } : {})
  });
});
