import type { Neighbour } from "@/lib/neighbours";
import { inLocalities, servingFromOutside } from "@/lib/locality-filter";
import {
  BUSINESSES_PER_PAGE,
  getPublicBusinesses
} from "@/lib/queries/getPublicBusinesses";
import { createClient } from "@/lib/supabase/server";

/** Quem vem de fora só aparece nesta página, por isso não é cortado aos 12. */
const MAX_SERVING = 200;

/**
 * Os primeiros negócios com morada lá, com o total, e, à parte, os de fora que
 * lá prestam serviços. A lista completa está em `/negocios?local=<slug>`.
 */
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
      limit: BUSINESSES_PER_PAGE,
      where: inLocalities(neighbour.localities)
    }),
    ids.length > 0
      ? getPublicBusinesses({
          limit: MAX_SERVING,
          where: servingFromOutside(ids, neighbour.localities)
        })
      : null
  ]);

  return {
    located: located.businesses,
    locatedTotal: located.total,
    serving: serving?.businesses ?? []
  };
}
