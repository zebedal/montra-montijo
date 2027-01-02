import { getRequestBusinesses } from "@/lib/queries/request-businesses";
import {
  protectRequestRoute,
  requestResponse
} from "@/lib/service-request-api";

/** Os negócios de cada tipo de serviço, para a app. São dados públicos. */
export const POST = protectRequestRoute(async () => {
  const services = await getRequestBusinesses();
  return services
    ? requestResponse({ services })
    : requestResponse(
        { error: "Não foi possível concluir. Tente outra vez." },
        503
      );
});
