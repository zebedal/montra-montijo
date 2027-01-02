import { NextRequest, NextResponse } from "next/server";

import { buildFreeMonthEndingEmail } from "@/lib/emails/free-month";
import { fetchAllRows } from "@/lib/fetch-all-rows";
import {
  FREE_MONTH_ACTIVE,
  FREE_MONTH_ENDED,
  getFreeMonthReminderLimit,
  getFreeMonthStart
} from "@/lib/free-month";
import { getChoosePlanPath } from "@/lib/monthly-report";
import { sendReservedEmailOnce } from "@/lib/resend/sendReservedEmailOnce";
import { getSiteUrl } from "@/lib/site-url";
import { isStoreConfigured } from "@/lib/store/getStoreSubscriptions";
import { syncOverdueStoreSubscriptions } from "@/lib/store/syncStoreSubscription";
import { supabaseAdmin } from "@/lib/supabase/admin";

type EndingBusiness = {
  id: string;
  user_id: string;
  name: string;
  current_period_end: string;
};

async function sendEndingEmail(business: EndingBusiness) {
  const { data: events, error: eventsError } = await fetchAllRows((from, to) =>
    supabaseAdmin
      .from("business_events")
      .select("event_type")
      .eq("business_id", business.id)
      .neq("event_type", "campaign_view")
      .gte(
        "created_at",
        getFreeMonthStart(business.current_period_end).toISOString()
      )
      .order("id")
      .range(from, to)
  );
  if (eventsError) throw eventsError;

  const { data, error: userError } =
    await supabaseAdmin.auth.admin.getUserById(business.user_id);
  if (userError) throw userError;
  if (!data.user?.email) throw new Error("O dono não tem email.");

  const pageViews = events.filter(
    ({ event_type }) => event_type === "page_view"
  ).length;

  await sendReservedEmailOnce({
    emailType: "free_month_ending",
    userId: business.user_id,
    businessId: business.id,
    to: data.user.email,
    message: buildFreeMonthEndingEmail({
      businessName: business.name,
      endsAt: business.current_period_end,
      pageViews,
      interactions: events.length - pageViews,
      choosePlanUrl: `${getSiteUrl()}${getChoosePlanPath(business.id)}`
    })
  });
}

/** Termina os meses grátis que chegaram ao fim e avisa os que estão quase. */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;

  if (
    !cronSecret ||
    request.headers.get("authorization") !== `Bearer ${cronSecret}`
  ) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const now = new Date();

  // Os filtros protegem quem ativou um plano pago durante o mês grátis.
  const { data: ended, error: endError } = await supabaseAdmin
    .from("businesses")
    .update({
      plan: "free",
      subscription_status: FREE_MONTH_ENDED,
      current_period_end: null
    })
    .eq("subscription_status", FREE_MONTH_ACTIVE)
    .is("stripe_subscription_id", null)
    .lte("current_period_end", now.toISOString())
    .select("id");

  if (endError) {
    console.error("Erro ao terminar os meses grátis:", endError);
    return NextResponse.json(
      { error: "Não foi possível terminar os meses grátis." },
      { status: 500 }
    );
  }

  const { data: ending, error: endingError } = await supabaseAdmin
    .from("businesses")
    .select("id, user_id, name, current_period_end")
    .eq("subscription_status", FREE_MONTH_ACTIVE)
    .is("stripe_subscription_id", null)
    .lte("current_period_end", getFreeMonthReminderLimit(now).toISOString());

  if (endingError) {
    console.error("Erro ao obter os meses grátis a terminar:", endingError);
    return NextResponse.json(
      { error: "Não foi possível obter os meses grátis a terminar." },
      { status: 500 }
    );
  }

  let failed = 0;

  for (const business of (ending ?? []) as EndingBusiness[]) {
    try {
      await sendEndingEmail(business);
    } catch (error) {
      failed += 1;
      console.error("Falhou o aviso de fim do mês grátis:", {
        businessId: business.id,
        error
      });
    }
  }

  // Se o aviso da loja se perder, o plano comprado na app acerta-se aqui.
  if (isStoreConfigured()) {
    try {
      failed += await syncOverdueStoreSubscriptions(now);
    } catch (error) {
      failed += 1;
      console.error("Erro ao confirmar os planos comprados na app:", error);
    }
  }

  return NextResponse.json(
    {
      success: failed === 0,
      ended: ended?.length ?? 0,
      ending: ending?.length ?? 0,
      failed
    },
    { status: failed === 0 ? 200 : 500 }
  );
}
