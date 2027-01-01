import { createClient } from "@/lib/supabase/server";
import { getPublicStorageUrl } from "@/lib/helpers";
import { getAdminPreviewUserId } from "@/lib/auth/getAdminPreviewUserId";
import { compareSearchResults } from "@/lib/business-listing";
import type { Neighbour } from "@/lib/neighbours";
import { keepInNeighbour, searchQueryVariants } from "@/lib/search-query";
import type { BusinessPlan } from "@/lib/business-plan";

const SEARCH_MAX_RESULTS = 100;

export type SearchMatchType =
  | "business_name"
  | "category"
  | "category_term"
  | "description"
  | "city"
  | "partial";

type SearchBusinessRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  city: string | null;
  plan: BusinessPlan;
  category_id: string | null;
  category_name: string | null;
  category_slug: string | null;
  relevance: number;
  match_type: SearchMatchType;
};

export type SearchBusinessResult = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  city: string | null;
  plan: BusinessPlan;

  category: {
    id: string;
    name: string;
    slug: string;
  } | null;

  relevance: number;
  matchType: SearchMatchType;
};

type SearchBusinessesOptions = {
  limit?: number;
  offset?: number;
  /** Só quem fica ou presta serviços neste concelho vizinho. */
  neighbour?: Neighbour;
};

export async function searchBusinesses(
  query: string,
  options: SearchBusinessesOptions = {}
): Promise<SearchBusinessResult[]> {
  const normalizedQuery = query.trim();

  if (!normalizedQuery) {
    return [];
  }

  const limit = options.limit ?? 30;
  const offset = options.offset ?? 0;

  const supabase = await createClient();
  const adminPreviewUserId = await getAdminPreviewUserId();

  let rows: SearchBusinessRow[];

  try {
    rows = await searchQueryVariants(normalizedQuery, async (variant) => {
      const { data, error } = await supabase.rpc("search_businesses", {
        p_query: variant,
        // A função SQL só dá prioridade ao Premium: pedimos o máximo que ela
        // devolve e ordenamos aqui, para o Destaque também desempatar.
        p_limit: SEARCH_MAX_RESULTS,
        p_offset: 0
      });

      if (error) throw error;

      return (data ?? []) as SearchBusinessRow[];
    });
  } catch (error) {
    console.error("Erro ao pesquisar negócios:", error);
    return [];
  }

  rows.sort(compareSearchResults);

  if (options.neighbour && rows.length > 0) {
    const { data: areas, error } = await supabase
      .from("business_service_areas")
      .select("business_id")
      .eq("area_slug", options.neighbour.slug);

    if (error) {
      console.error("Erro ao obter quem presta serviços no concelho:", error);
    }

    rows = keepInNeighbour(
      rows,
      options.neighbour,
      new Set((areas ?? []).map((area) => area.business_id as string))
    );
  }

  if (rows.length === 0) {
    return [];
  }

  let visibilityQuery = supabase
    .from("businesses")
    .select("id")
    .in(
      "id",
      rows.map((row) => row.id)
    );

  visibilityQuery = adminPreviewUserId
    ? visibilityQuery.or(
        `is_visible.eq.true,user_id.eq.${adminPreviewUserId}`
      )
    : visibilityQuery.eq("is_visible", true);

  const { data: visibleBusinesses, error: visibilityError } =
    await visibilityQuery;

  if (visibilityError) {
    console.error(
      "Erro ao confirmar a visibilidade dos negócios:",
      visibilityError
    );
    return [];
  }

  const visibleBusinessIds = new Set(
    (visibleBusinesses ?? []).map((business) => business.id)
  );

  return rows
    .filter((row) => visibleBusinessIds.has(row.id))
    .slice(offset, offset + limit)
    .map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      logoUrl: getPublicStorageUrl(row.logo_url),
      city: row.city,
      plan: row.plan,

      category:
        row.category_id && row.category_name && row.category_slug
          ? {
              id: row.category_id,
              name: row.category_name,
              slug: row.category_slug
            }
          : null,

      relevance: row.relevance,
      matchType: row.match_type
    }));
}
