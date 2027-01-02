import { fetchAllRows } from "@/lib/fetch-all-rows";
import { getPublicBusinesses } from "@/lib/queries/getPublicBusinesses";
import { createClient } from "@/lib/supabase/server";
import { getZoneByAddress, groupBySector, type Zone } from "@/lib/zones";

/**
 * Os negócios com morada nas ruas da zona, por setor. Com um erro, falha: uma
 * página vazia faria o Google retirá-la.
 */
export async function getZoneBusinesses(zone: Zone) {
  const supabase = await createClient();
  const { data: addresses, error } = await fetchAllRows((from, to) =>
    supabase
      .from("businesses")
      .select("id, street, city")
      .eq("is_visible", true)
      .eq("city", zone.locality)
      .not("street", "is", null)
      .order("id")
      .range(from, to)
  );
  if (error) throw new Error("Erro ao obter a zona.", { cause: error });

  const ids = addresses
    .filter((address) => getZoneByAddress(address) === zone)
    .map(({ id }) => id as string);
  if (ids.length === 0) return { businesses: [], groups: [] };

  const [{ businesses }, sectors] = await Promise.all([
    getPublicBusinesses({
      limit: ids.length,
      where: `id.in.(${ids.join(",")})`
    }),
    supabase.from("categories").select("slug, sector:business_sectors(name)")
  ]);
  if (businesses.length === 0 || sectors.error) {
    throw new Error("Erro ao obter os negócios da zona.", {
      cause: sectors.error
    });
  }

  const sectorByCategory = new Map(
    sectors.data.map(({ slug, sector }) => [
      slug as string,
      [sector].flat()[0]?.name as string | undefined
    ])
  );

  return {
    businesses,
    groups: groupBySector(businesses, ({ category }) =>
      category ? sectorByCategory.get(category.slug) : undefined
    )
  };
}
