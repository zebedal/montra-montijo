import type { SupabaseClient } from "@supabase/supabase-js";

const RECENT_DAYS = 30;

/** Visitas e contactos dos últimos 30 dias, com a sessão do proprietário. */
export async function getRecentBusinessActivity(
  supabase: SupabaseClient,
  businessId: string
) {
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - RECENT_DAYS);

  const countEvents = () =>
    supabase
      .from("business_events")
      .select("id", { count: "exact", head: true })
      .eq("business_id", businessId)
      .gte("created_at", since.toISOString());

  const [views, interactions] = await Promise.all([
    countEvents().eq("event_type", "page_view"),
    countEvents().not("event_type", "in", "(page_view,campaign_view)")
  ]);

  if (views.error || interactions.error) {
    console.error(
      "Erro ao obter a atividade recente do negócio:",
      views.error ?? interactions.error
    );
  }

  return {
    pageViews: views.count ?? 0,
    interactions: interactions.count ?? 0
  };
}
