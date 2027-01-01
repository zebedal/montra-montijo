import { TERRA } from "@/lib/terra";
import { normalizeText } from "@/lib/utils";

/** Um concelho vizinho, pequeno demais para ter montra própria. */
export type Neighbour = {
  /** Igual ao `slug` em `serviceAreas`. */
  slug: string;
  name: string;
  of: string;
  in: string;
  localities: readonly string[];
};

export const NEIGHBOURS: readonly Neighbour[] = TERRA.neighbours;

export function getNeighbour(slug: string): Neighbour | undefined {
  return NEIGHBOURS.find((neighbour) => neighbour.slug === slug);
}

export function getNeighbourByLocality(
  locality: string | null | undefined
): Neighbour | undefined {
  return NEIGHBOURS.find(({ localities }) =>
    localities.some((name) => name === locality)
  );
}

/** «cabeleireiro em Alcochete» dá Alcochete; também reconhece as freguesias. */
export function getNeighbourInQuery(query: string): Neighbour | undefined {
  const text = ` ${normalizeText(query).split(/\s+/).join(" ")} `;

  return NEIGHBOURS.find(({ name, localities }) =>
    [name, ...localities].some((place) =>
      text.includes(` ${normalizeText(place)} `)
    )
  );
}

/** «no Montijo», ou «em Alcochete» quando a morada é de lá. */
export function getPlaceIn(locality?: string | null): string {
  return getNeighbourByLocality(locality)?.in ?? TERRA.in;
}

const areas = [TERRA.of, ...NEIGHBOURS.map((neighbour) => neighbour.of)];

/** «do concelho do Montijo» ou «dos concelhos do Montijo e de Alcochete». */
export const OF_COVERED_AREA =
  areas.length === 1
    ? `do concelho ${areas[0]}`
    : `dos concelhos ${areas.slice(0, -1).join(", ")} e ${areas.at(-1)}`;
