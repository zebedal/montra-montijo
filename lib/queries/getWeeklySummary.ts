import "server-only";

import { getBusinessPlanLabel, parsePaidBusinessPlan } from "@/lib/business-plan";
import type { WeeklySummary } from "@/lib/emails/weekly-summary";
import { fetchAllRows } from "@/lib/fetch-all-rows";
import { isStoreConfigured } from "@/lib/store/getStoreSubscriptions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { summarizeVisits, type WeeklyPeriod } from "@/lib/weekly-summary";

const PAYING_STATUSES = ["active", "trialing", "past_due"];

/** Lança erro se alguma leitura falhar, para nunca mostrar zeros enganadores. */
export async function getWeeklySummary(
  period: WeeklyPeriod
): Promise<WeeklySummary> {
  const start = period.start.toISOString();
  const end = period.end.toISOString();

  const [
    newAccounts,
    totalAccounts,
    businesses,
    claims,
    pendingClaims,
    quotes,
    deliveries,
    paying,
    events
  ] = await Promise.all([
    supabaseAdmin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .gte("created_at", start)
      .lt("created_at", end),
    supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
    fetchAllRows((from, to) =>
      supabaseAdmin
        .from("businesses")
        .select("id, name, user_id, created_at")
        .order("id")
        .range(from, to)
    ),
    fetchAllRows((from, to) =>
      supabaseAdmin
        .from("business_claims")
        .select("business_id")
        .gte("created_at", start)
        .lt("created_at", end)
        .order("id")
        .range(from, to)
    ),
    supabaseAdmin
      .from("business_claims")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    fetchAllRows((from, to) =>
      supabaseAdmin
        .from("business_quote_requests")
        .select("business_id")
        .gte("created_at", start)
        .lt("created_at", end)
        .order("id")
        .range(from, to)
    ),
    fetchAllRows((from, to) =>
      supabaseAdmin
        .from("transactional_email_deliveries")
        .select("business_id, email_type")
        .or(
          'email_type.like."plan_activated:*",email_type.like."renewal_failed:*",email_type.eq.subscription_cancelled'
        )
        .gte("sent_at", start)
        .lt("sent_at", end)
        .order("id")
        .range(from, to)
    ),
    supabaseAdmin
      .from("businesses")
      .select("id", { count: "exact", head: true })
      .in("plan", ["featured", "premium"])
      .not("stripe_subscription_id", "is", null)
      .in("subscription_status", PAYING_STATUSES),
    fetchAllRows((from, to) =>
      supabaseAdmin
        .from("business_events")
        .select("business_id, event_type, created_at")
        .gte("created_at", period.previousStart.toISOString())
        .lt("created_at", end)
        .order("id")
        .range(from, to)
    )
  ]);

  const payingInStores = isStoreConfigured()
    ? await supabaseAdmin
        .from("store_subscriptions")
        .select("business_id", { count: "exact", head: true })
        .in("status", ["active", "past_due"])
    : { count: 0, error: null };

  for (const { error } of [
    payingInStores,
    newAccounts,
    totalAccounts,
    businesses,
    claims,
    pendingClaims,
    quotes,
    deliveries,
    paying,
    events
  ]) {
    if (error) throw error;
  }

  const names = new Map(businesses.data.map(({ id, name }) => [id, name]));
  const nameOf = (businessId: string | null) =>
    names.get(businessId) ?? "Negócio apagado";
  const newBusinesses = businesses.data.filter(({ created_at }) => {
    const createdAt = new Date(created_at);
    return createdAt >= period.start && createdAt < period.end;
  });
  const isMontraBusiness = ({ user_id }: { user_id: string | null }) =>
    !user_id || user_id === process.env.ADMIN_USER_ID;
  const deliveriesOf = (prefix: string) =>
    deliveries.data.filter(({ email_type }) => email_type.startsWith(prefix));
  const visits = summarizeVisits(events.data, period);

  return {
    periodLabel: period.label,
    newAccounts: newAccounts.count ?? 0,
    totalAccounts: totalAccounts.count ?? 0,
    newOwnerBusinesses: newBusinesses
      .filter((business) => !isMontraBusiness(business))
      .map(({ name }) => name),
    newMontraBusinesses: newBusinesses.filter(isMontraBusiness).length,
    newClaims: claims.data.map(({ business_id }) => nameOf(business_id)),
    pendingClaims: pendingClaims.count ?? 0,
    quoteRequests: quotes.data.map(({ business_id }) => nameOf(business_id)),
    activatedPlans: deliveriesOf("plan_activated:").map(
      ({ business_id, email_type }) => {
        const plan = parsePaidBusinessPlan(email_type.split(":")[1]);
        return plan
          ? `${nameOf(business_id)} – ${getBusinessPlanLabel(plan)}`
          : nameOf(business_id);
      }
    ),
    cancelledPlans: deliveriesOf("subscription_cancelled").map(
      ({ business_id }) => nameOf(business_id)
    ),
    failedRenewals: deliveriesOf("renewal_failed:").map(({ business_id }) =>
      nameOf(business_id)
    ),
    payingBusinesses: (paying.count ?? 0) + (payingInStores.count ?? 0),
    pageViews: visits.pageViews,
    previousPageViews: visits.previousPageViews,
    interactions: visits.interactions,
    topBusinesses: visits.topBusinesses.map(({ businessId, views }) => ({
      name: nameOf(businessId),
      views
    }))
  };
}
