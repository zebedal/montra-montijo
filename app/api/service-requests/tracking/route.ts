import { trackRequest } from "@/lib/queries/service-requests";
import { notifyAfterResponse } from "@/lib/resend/sendServiceRequestEmails";
import {
  readJsonBody,
  trackingActionSchema
} from "@/lib/service-request-access";
import {
  protectRequestRoute,
  requestNotFound,
  requestResponse
} from "@/lib/service-request-api";

/**
 * O lado de quem pediu. O código vem no corpo, para não ficar nos registos do
 * servidor, e ler também é um POST: abrir o link nunca altera nada.
 */
export const POST = protectRequestRoute(async (request) => {
  const parsed = trackingActionSchema.safeParse(
    await readJsonBody(request, 2_000)
  );
  if (!parsed.success) return requestNotFound();

  const result = await trackRequest(parsed.data);
  if (!result) return requestNotFound();
  notifyAfterResponse(result.event);
  return requestResponse(result.view);
});
