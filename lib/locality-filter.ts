import { NEIGHBOURS } from "@/lib/neighbours";
import { TERRA } from "@/lib/terra";
import { createSlug } from "@/lib/utils";

const HOME_SLUG = createSlug(TERRA.shortName);

const toList = (values: readonly string[]) =>
  `(${values.map((value) => `"${value}"`).join(",")})`;

/** Filtro do Supabase para os negócios com morada numa destas localidades. */
export const inLocalities = (localities: readonly string[]) =>
  `city.in.${toList(localities)}`;

/** Filtro para estes negócios, sem os que têm morada nas localidades. */
export const servingFromOutside = (
  ids: readonly string[],
  localities: readonly string[]
) =>
  `and(id.in.(${ids.join(",")}),or(city.is.null,city.not.in.${toList(localities)}))`;

/** Os negócios sem morada publicada contam como sendo da montra. */
export const LOCALITY_FILTERS: readonly {
  slug: string;
  name: string;
  in: string;
  where: string;
}[] =
  NEIGHBOURS.length === 0
    ? []
    : [
        {
          slug: HOME_SLUG,
          name: TERRA.shortName,
          in: TERRA.in,
          where: `city.is.null,city.not.in.${toList(
            NEIGHBOURS.flatMap(({ localities }) => localities)
          )}`
        },
        ...NEIGHBOURS.map(({ slug, name, in: inPlace, localities }) => ({
          slug,
          name,
          in: inPlace,
          where: inLocalities(localities)
        }))
      ];

export function getLocalityFilter(value: string | string[] | undefined) {
  return LOCALITY_FILTERS.find(({ slug }) => slug === value);
}

/** A âncora evita voltar ao topo da página ao mudar de filtro. */
export function getBusinessesHref({
  page = 1,
  local
}: {
  page?: number;
  local?: string;
}): string {
  const params = new URLSearchParams();
  if (local) params.set("local", local);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();

  return `/negocios${query ? `?${query}` : ""}#negocios`;
}
