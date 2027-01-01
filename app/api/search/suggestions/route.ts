import { NextResponse } from "next/server";

import { searchBusinesses } from "@/lib/queries/searchBusinesses";
import { createClient } from "@/lib/supabase/server";
import {
  matchCategories,
  matchSectors,
  normalizeSearchValue,
  type CategoryRow
} from "@/lib/search-suggestions";
import {
  removePlaceName,
  splitNeighbourQuery,
  toSingular
} from "@/lib/search-query";
import type { BusinessPlan } from "@/lib/business-plan";

type Suggestion =
  | {
      type: "sector";
      label: string;
      value: string;
      slug: string;
    }
  | {
      type: "category";
      label: string;
      value: string;
      slug: string;
    }
  | {
      type: "business";
      label: string;
      value: string;
      businessId: string;
      categoryName: string | null;
      slug: string;
      plan: "free" | "featured" | "premium";
    };

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const query = url.searchParams.get("query")?.trim() ?? "";

    if (query.length < 2 || !normalizeSearchValue(query)) {
      return NextResponse.json({
        suggestions: []
      });
    }

    const supabase = await createClient();
    const { neighbour, rest } = splitNeighbourQuery(query);
    const searched = rest || query;

    const [
      businesses,
      { data: categoryData, error: categoriesError },
      { data: sectorData, error: sectorsError }
    ] =
      await Promise.all([
        searchBusinesses(searched, {
          limit: 6,
          neighbour: rest ? neighbour : undefined
        }),

        supabase
          .from("categories")
          .select(
            `
            id,
            name,
            slug,
            search_terms
          `
          )
          .order("name", {
            ascending: true
          }),

        supabase
          .from("business_sectors")
          .select("id,name,slug")
          .order("position", { ascending: true })
      ]);

    if (categoriesError) {
      console.error("Erro ao pesquisar categorias:", categoriesError);

      throw new Error("Não foi possível pesquisar as categorias.");
    }

    if (sectorsError && sectorsError.code !== "PGRST205") {
      console.error("Erro ao pesquisar setores:", sectorsError);
    }

    const sectors = sectorData ?? [];
    const categories = (categoryData ?? []) as CategoryRow[];
    const typed = removePlaceName(searched);
    const singular = toSingular(typed);

    let matchedSectors = matchSectors(sectors, typed);
    if (matchedSectors.length === 0) {
      matchedSectors = matchSectors(sectors, singular);
    }

    let matchedCategories = matchCategories(categories, typed);
    if (matchedCategories.length === 0) {
      matchedCategories = matchCategories(categories, singular);
    }

    const sectorSuggestions: Suggestion[] = matchedSectors.map((sector) => ({
      type: "sector",
      label: sector.name,
      value: sector.name,
      slug: sector.slug
    }));

    const categorySuggestions: Suggestion[] = matchedCategories.map((category) => ({
      type: "category",
      label: category.name,
      value: category.name,
      slug: category.slug
    }));

    const businessSuggestions: Suggestion[] = businesses
      .slice(0, 4)
      .map((business) => ({
        type: "business",
        label: business.name,
        value: business.name,
        businessId: business.id,
        slug: business.slug,
        categoryName: business.category?.name ?? null,
        plan: business.plan as BusinessPlan
      }));

    return NextResponse.json({
      suggestions: [
        ...sectorSuggestions,
        ...categorySuggestions,
        ...businessSuggestions
      ].slice(0, 7)
    });
  } catch (error) {
    console.error("Erro ao obter sugestões:", error);

    return NextResponse.json(
      {
        suggestions: [],
        error: "Não foi possível obter sugestões."
      },
      {
        status: 500
      }
    );
  }
}
