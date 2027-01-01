import type { OpeningHourEntry } from "@/lib/business-opening-status";
import type { BusinessPlan } from "@/lib/business-plan";
import { fetchAllRows } from "@/lib/fetch-all-rows";
import {
  belongsOnNearbyMap,
  hasValidCoordinates,
  type NearbyBusiness
} from "@/lib/nearby";
import { createClient } from "@/lib/supabase/server";

type Sector = { name: string; slug: string; position: number };

type BusinessRow = {
  id: string;
  name: string;
  slug: string;
  plan: BusinessPlan;
  street: string | null;
  number: string | null;
  latitude: number | null;
  longitude: number | null;
  is_24_hours: boolean | null;
  hours: OpeningHourEntry[] | null;
  description: string | null;
  specialties: { specialty: { name: string } | null }[] | null;
  category: {
    name: string;
    slug: string;
    search_terms: string[] | null;
    sector: Sector | null;
  } | null;
};

/** Devolve `null` se a leitura falhar, para não parecer que não há negócios. */
export async function getNearbyBusinesses(): Promise<NearbyBusiness[] | null> {
  const supabase = await createClient();
  const { data, error } = await fetchAllRows((from, to) =>
    supabase
      .from("businesses")
      .select(
        `id, name, slug, description, plan, street, number, latitude, longitude, is_24_hours,
      hours:business_hours (day, open_time, close_time, is_closed),
      specialties:business_specialties (specialty:specialties (name)),
      category:categories (name, slug, search_terms, sector:business_sectors (name, slug, position))`
      )
      .eq("is_visible", true)
      .not("latitude", "is", null)
      .not("longitude", "is", null)
      .order("id")
      .range(from, to)
  );

  if (error) {
    console.error("Erro ao obter os negócios do mapa:", error);
    return null;
  }

  return (data as unknown as BusinessRow[]).flatMap((row) => {
    if (
      !hasValidCoordinates(row) ||
      !row.category?.sector ||
      !belongsOnNearbyMap(row.category.slug)
    ) {
      return [];
    }

    return [
      {
        id: row.id,
        name: row.name,
        slug: row.slug,
        plan: row.plan,
        address: [row.street, row.number].filter(Boolean).join(", ") || null,
        latitude: row.latitude,
        longitude: row.longitude,
        is24Hours: Boolean(row.is_24_hours),
        hours: row.hours ?? [],
        category: { name: row.category.name, slug: row.category.slug },
        sector: row.category.sector,
        keywords: [
          row.name,
          row.category.name,
          ...(row.category.search_terms ?? []),
          ...(row.specialties ?? []).map(({ specialty }) => specialty?.name),
          row.street
        ]
          .filter(Boolean)
          .join(" "),
        description: row.description ?? ""
      }
    ];
  });
}
