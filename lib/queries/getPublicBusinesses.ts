import { getLisbonDate } from "@/lib/lisbon-date";
import { getPublicStorageUrl } from "@/lib/helpers";
import { splitListingPage } from "@/lib/business-listing";
import { createClient } from "@/lib/supabase/server";

import type { PublicBusiness } from "@/types/business";
import type { BusinessPlan } from "@/lib/business-plan";
import { getAdminPreviewUserId } from "@/lib/auth/getAdminPreviewUserId";

export const BUSINESSES_PER_PAGE = 12;

const BUSINESS_COLUMNS = `
  id,
  name,
  slug,
  description,
  logo_url,
  city,
  plan,
  images:business_images (
    url,
    position
  ),
  specialties:business_specialties (
    specialty:specialties (id, name, slug)
  ),
  category:categories (
    name,
    slug
  )
` as const;

type GetPublicBusinessesOptions = {
  page?: number;
  limit?: number;
  /** Só os negócios com um destes valores na coluna. */
  only?: { column: "city" | "id"; values: readonly string[] };
};

export type GetPublicBusinessesResult = {
  businesses: PublicBusiness[];
  total: number;
  page: number;
  totalPages: number;
};

type CategoryRelation = {
  name: string;
  slug: string;
};

type BusinessRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  city: string | null;
  plan: BusinessPlan;
  images: {
    url: string;
    position: number | null;
  }[];
  specialties: {
    specialty:
      | { id: string; name: string; slug: string }
      | { id: string; name: string; slug: string }[]
      | null;
  }[];
  category: CategoryRelation | CategoryRelation[] | null;
};

function normalizeCategory(
  category: BusinessRow["category"]
): CategoryRelation | null {
  if (!category) {
    return null;
  }

  if (Array.isArray(category)) {
    return category[0] ?? null;
  }

  return category;
}

export async function getPublicBusinesses({
  page = 1,
  limit = BUSINESSES_PER_PAGE,
  only
}: GetPublicBusinessesOptions = {}): Promise<GetPublicBusinessesResult> {
  const supabase = await createClient();
  const adminPreviewUserId = await getAdminPreviewUserId();

  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 12;

  const visibilityFilter = adminPreviewUserId
    ? `is_visible.eq.true,user_id.eq.${adminPreviewUserId}`
    : "is_visible.eq.true";

  let paidQuery = supabase
    .from("businesses")
    .select(BUSINESS_COLUMNS)
    .or(visibilityFilter)
    .in("plan", ["featured", "premium"]);
  let freeCountQuery = supabase
    .from("businesses")
    .select("id", { count: "exact", head: true })
    .or(visibilityFilter)
    .eq("plan", "free");
  let freeQuery = supabase
    .from("businesses")
    .select(BUSINESS_COLUMNS)
    .or(visibilityFilter)
    .eq("plan", "free");

  if (only) {
    paidQuery = paidQuery.in(only.column, only.values);
    freeCountQuery = freeCountQuery.in(only.column, only.values);
    freeQuery = freeQuery.in(only.column, only.values);
  }

  // Ordenar tudo por `plan` punha o Destaque depois do Gratuito (ordem
  // alfabética). Os planos pagos são por isso pedidos à parte.
  const [paidResult, freeCountResult] = await Promise.all([
    paidQuery
      .order("plan", { ascending: false })
      .order("created_at", { ascending: false }),
    freeCountQuery
  ]);

  const paidRows = (paidResult.data ?? []) as BusinessRow[];
  const freeCount = freeCountResult.count ?? 0;
  const { paidStart, paidEnd, freeFrom, freeLimit } = splitListingPage({
    page: safePage,
    limit: safeLimit,
    paidCount: paidRows.length
  });

  const freeResult =
    freeLimit > 0 && freeFrom < freeCount
      ? await freeQuery
          .order("created_at", { ascending: false })
          // Desempata os criados ao mesmo tempo, para não se repetirem entre páginas.
          .order("id")
          .range(freeFrom, freeFrom + freeLimit - 1)
      : { data: [], error: null };

  const error = paidResult.error ?? freeCountResult.error ?? freeResult.error;

  if (error) {
    console.error("Erro ao obter os negócios públicos:", error);

    return {
      businesses: [],
      total: 0,
      page: safePage,
      totalPages: 0
    };
  }

  const rows = [
    ...paidRows.slice(paidStart, paidEnd),
    ...((freeResult.data ?? []) as BusinessRow[])
  ];
  const { data: activeCampaigns } = rows.length
    ? await supabase
        .from("business_campaigns")
        .select("business_id")
        .in("business_id", rows.map((business) => business.id))
        .eq("is_active", true)
        .lte("starts_on", getLisbonDate())
        .gte("ends_on", getLisbonDate())
    : { data: [] };
  const campaignBusinessIds = new Set(
    (activeCampaigns ?? []).map((campaign) => campaign.business_id)
  );
  const total = paidRows.length + freeCount;
  const totalPages = Math.ceil(total / safeLimit);

  const businesses: PublicBusiness[] = rows.map((business) => {
    const firstImage = [...(business.images ?? [])].sort(
      (a, b) => (a.position ?? 0) - (b.position ?? 0)
    )[0];

    return {
      id: business.id,
      slug: business.slug,
      name: business.name,
      description: business.description,
      logoUrl: getPublicStorageUrl(business.logo_url),
      imageUrl: getPublicStorageUrl(firstImage?.url),
      specialties: (business.specialties ?? [])
        .map((item) =>
          Array.isArray(item.specialty)
            ? (item.specialty[0] ?? null)
            : item.specialty
        )
        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
      city: business.city,
      plan: business.plan,
      hasActiveCampaign: campaignBusinessIds.has(business.id),
      category: normalizeCategory(business.category)
    };
  });

  return {
    businesses,
    total,
    page: safePage,
    totalPages
  };
}
