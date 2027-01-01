import type { Neighbour } from "@/lib/neighbours";
import { inLocalities } from "@/lib/locality-filter";
import { getPublicBusinesses } from "@/lib/queries/getPublicBusinesses";
import { createClient } from "@/lib/supabase/server";

/** Chega para um concelho pequeno, sem páginas. */
const MAX_BUSINESSES = 200;

/** Os negócios com morada lá e, à parte, os de fora que lá prestam serviços. */
export async function getNeighbourBusinesses(neighbour: Neighbour) {
  const supabase = await createClient();
  const { data: areas, error } = await supabase
    .from("business_service_areas")
    .select("business_id")
    .eq("area_slug", neighbour.slug);

  if (error) {
    console.error("Erro ao obter quem presta serviços no concelho:", error);
  }

  const ids = (areas ?? []).map((area) => area.business_id as string);
  const [located, serving] = await Promise.all([
    getPublicBusinesses({
      limit: MAX_BUSINESSES,
      where: inLocalities(neighbour.localities)
    }),
    ids.length > 0
      ? getPublicBusinesses({
          limit: MAX_BUSINESSES,
          where: `id.in.(${ids.join(",")})`
        })
      : null
  ]);
  const locatedIds = new Set(located.businesses.map(({ id }) => id));

  return {
    located: located.businesses,
    serving: (serving?.businesses ?? []).filter(({ id }) => !locatedIds.has(id))
  };
}
