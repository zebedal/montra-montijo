import { NextResponse, type NextRequest } from "next/server";

import { buildQuoteRequestReminderEmail } from "@/lib/emails/quote-request-reminder";
import { fetchAllRows } from "@/lib/fetch-all-rows";
import {
  getQuoteReminderEmailType,
  getQuoteReminderWindow,
  getRequestsToRemind
} from "@/lib/quote-request-reminder";
import { sendReservedEmailOnce } from "@/lib/resend/sendReservedEmailOnce";
import { getSiteUrl } from "@/lib/site-url";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const maxDuration = 60;

type QuoteRequestRow = {
  id: string;
  business_id: string;
  owner_user_id: string;
  requester_name: string;
  requester_phone: string | null;
  requester_email: string | null;
  description: string;
  status: string;
  created_at: string;
  business: { name: string; user_id: string | null } | null;
};

/** Devolve quantos emails saíram para este negócio: um ou nenhum. */
async function remindBusiness(businessId: string, requests: QuoteRequestRow[]) {
  const { data: deliveries, error: deliveriesError } = await supabaseAdmin
    .from("transactional_email_deliveries")
    .select("email_type")
    .eq("business_id", businessId)
    .in(
      "email_type",
      requests.map(({ id }) => getQuoteReminderEmailType(id))
    );
  if (deliveriesError) throw deliveriesError;

  const pending = getRequestsToRemind(
    requests,
    deliveries.map(({ email_type }) => email_type)
  );
  const latest = pending.at(-1);
  if (!latest?.business) return 0;

  const { data, error: userError } =
    await supabaseAdmin.auth.admin.getUserById(latest.owner_user_id);
  if (userError) throw userError;
  if (!data.user?.email) throw new Error("O dono não tem email.");

  await sendReservedEmailOnce({
    emailType: getQuoteReminderEmailType(latest.id),
    userId: latest.owner_user_id,
    businessId,
    to: data.user.email,
    message: buildQuoteRequestReminderEmail({
      businessName: latest.business.name,
      requests: pending,
      inboxUrl: `${getSiteUrl()}/area-cliente/pedidos-orcamento`
    })
  });
  return 1;
}

/** Lembra uma só vez os pedidos de orçamento sem resposta há dois dias. */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (
    !cronSecret ||
    request.headers.get("authorization") !== `Bearer ${cronSecret}`
  ) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const window = getQuoteReminderWindow(new Date());
  const { data, error } = await fetchAllRows((from, to) =>
    supabaseAdmin
      .from("business_quote_requests")
      .select(
        "id, business_id, owner_user_id, requester_name, requester_phone, requester_email, description, status, created_at, business:businesses(name, user_id)"
      )
      .gte("created_at", window.from.toISOString())
      .lte("created_at", window.to.toISOString())
      .order("id")
      .range(from, to)
  );
  if (error) {
    console.error("Erro ao obter os pedidos de orçamento sem resposta:", error);
    return NextResponse.json(
      { error: "Não foi possível obter os pedidos." },
      { status: 500 }
    );
  }

  // Se a ficha mudou de dono, o novo não vê o pedido e o antigo já não responde.
  const requests = (data as unknown as QuoteRequestRow[]).filter(
    ({ business, owner_user_id }) =>
      business?.user_id === owner_user_id &&
      owner_user_id !== process.env.ADMIN_USER_ID
  );

  let sent = 0;
  let failed = 0;
  for (const [businessId, group] of Map.groupBy(
    requests,
    ({ business_id }) => business_id
  )) {
    try {
      sent += await remindBusiness(businessId, group);
    } catch (reminderError) {
      failed += 1;
      console.error("Falhou o lembrete de pedido de orçamento:", {
        businessId,
        error: reminderError
      });
    }
  }

  return NextResponse.json(
    { success: failed === 0, sent, failed },
    { status: failed === 0 ? 200 : 500 }
  );
}
