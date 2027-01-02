import type { Metadata } from "next";

import { CampaignManager } from "@/components/area-cliente/CampaignManager";
import type { BusinessCampaign } from "@/lib/business-campaign";
import { hasCampaignAccess } from "@/lib/business-plan";
import { withStoreSubscriptions } from "@/lib/store/getStoreSubscriptions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";

export const metadata: Metadata = { title: "Campanhas" };

type Props = {
  searchParams: Promise<{ business_id?: string }>;
};

export default async function CampaignsPage({ searchParams }: Props) {
  const { business_id: requestedBusinessId } = await searchParams;
  const supabase = await createClient();
  const admin = await requireAdmin();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  const { data: ownedBusinesses } = await supabaseAdmin
    .from("businesses")
    .select(
      "id, name, slug, whatsapp_phone, is_visible, plan, stripe_subscription_id, subscription_status, cancel_at_period_end, current_period_end"
    )
    .eq("user_id", user!.id)
    .order("name");

  const businesses = (ownedBusinesses ?? []).filter((business) =>
    hasCampaignAccess(business.plan)
  );
  // Um negócio oculto só pode mudar de plano pela conta de administrador.
  const upgradableBusinesses = await withStoreSubscriptions(
    (ownedBusinesses ?? []).filter(
      (business) =>
        !hasCampaignAccess(business.plan) &&
        (business.is_visible || admin.authorized)
    )
  );

  const ids = businesses.map((business) => business.id);
  const { data: campaigns } = ids.length
    ? await supabase
        .from("business_campaigns")
        .select("*")
        .in("business_id", ids)
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <CampaignManager
      businesses={businesses}
      upgradableBusinesses={upgradableBusinesses}
      campaigns={(campaigns ?? []) as BusinessCampaign[]}
      initialBusinessId={requestedBusinessId}
      canPreviewHidden={admin.authorized}
    />
  );
}
