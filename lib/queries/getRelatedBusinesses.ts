import type { SupabaseClient } from "@supabase/supabase-js";

import type { BusinessPlan } from "@/lib/business-plan";
import { getPublicStorageUrl } from "@/lib/helpers";

import type { PublicBusiness } from "@/types/business";

type GetRelatedBusinessesOptions = {
  supabase: SupabaseClient;
  businessId: string;
  categoryId: string;
  limit?: number;
  adminPreviewUserId?: string | null;
};

type RelatedBusinessRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logo_url: string | null;
  city: string | null;
  plan: "free" | "featured" | "premium";
  category: {
    name: string;
    slug: string;
  } | null;
};

export async function getRelatedBusinesses({
  supabase,
  businessId,
  categoryId,
  limit = 3,
  adminPreviewUserId = null
}: GetRelatedBusinessesOptions): Promise<PublicBusiness[]> {
  const visibilityFilter = adminPreviewUserId
    ? `is_visible.eq.true,user_id.eq.${adminPreviewUserId}`
    : "is_visible.eq.true";

  function getByPlans(plans: BusinessPlan[]) {
    return supabase
      .from("businesses")
      .select(
        `
        id,
        slug,
        name,
        description,
        logo_url,
        city,
        plan,
        category:categories (
          name,
          slug
        )
      `
      )
      .eq("category_id", categoryId)
      .neq("id", businessId)
      .or(visibilityFilter)
      .in("plan", plans)
      .order("plan", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(limit);
  }

  // Primeiro os planos pagos; os gratuitos só completam a lista.
  const [paidResult, freeResult] = await Promise.all([
    getByPlans(["featured", "premium"]),
    getByPlans(["free"])
  ]);
  const error = paidResult.error ?? freeResult.error;

  if (error) {
    console.error("Erro ao obter negócios semelhantes:", error);

    return [];
  }

  const rows = [
    ...(paidResult.data ?? []),
    ...(freeResult.data ?? [])
  ].slice(0, limit);

  return (rows as unknown as RelatedBusinessRow[]).map((business) => ({
    id: business.id,
    slug: business.slug,
    name: business.name,
    description: business.description,
    logoUrl: getPublicStorageUrl(business.logo_url),
    city: business.city,
    plan: business.plan,
    category: business.category
  }));
}
