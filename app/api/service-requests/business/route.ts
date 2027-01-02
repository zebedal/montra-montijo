import { openBusinessRequest } from "@/lib/queries/service-requests";
import { notifyAfterResponse } from "@/lib/resend/sendServiceRequestEmails";
import {
  businessActionSchema,
  readJsonBody
} from "@/lib/service-request-access";
import {
  protectRequestRoute,
  requestNotFound,
  requestResponse
} from "@/lib/service-request-api";
import { hasLink } from "@/lib/service-request-filter";
import { createRequestClient } from "@/lib/supabase/request";

/** O lado do negócio, com o código do email ou com a sessão do dono. */
export const POST = protectRequestRoute(async (request) => {
  const parsed = businessActionSchema.safeParse(
    await readJsonBody(request, 2_000)
  );
  if (!parsed.success) return requestNotFound();

  const input = parsed.data;
  if (input.action === "respond" && hasLink(input.message)) {
    return requestResponse({ error: "Retire o link da mensagem." }, 400);
  }

  let userId: string | null = null;
  if (input.recipientId) {
    const supabase = await createRequestClient(request);
    const { data } = await supabase.auth.getUser();
    userId = data.user?.id ?? null;
  }

  const result = await openBusinessRequest(input, userId);
  if (!result) return requestNotFound();
  notifyAfterResponse(result.event);
  return requestResponse(result.view);
});
