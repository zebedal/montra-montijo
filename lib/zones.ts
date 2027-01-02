import { createSlug } from "@/lib/utils";
import { ZONES } from "@/terra/zones";

/** Uma zona de comércio da terra, como a baixa. Os dados estão em `terra/`. */
export type Zone = {
  slug: string;
  name: string;
  of: string;
  in: string;
  /** Há ruas com o mesmo nome noutras localidades. */
  locality: string;
  streets: readonly string[];
  intro: string;
  /** Quem representa o comércio da zona. A página não é oficial. */
  association?: { text: string; label: string; url: string };
};

export { ZONES };

/** «R. Bulhão Pato» e «Rua Bulhao Pato» são a mesma rua. */
const getStreetKey = (street: string) =>
  createSlug(street)
    .replace(/^r-/, "rua-")
    .replace(/^av-/, "avenida-")
    .replace(/^(tv|trav)-/, "travessa-");

export function getZone(slug: string): Zone | undefined {
  return ZONES.find((zone) => zone.slug === slug);
}

export function getZoneByAddress({
  street,
  city
}: {
  street: string | null;
  city: string | null;
}): Zone | undefined {
  if (!street) return undefined;
  const key = `${getStreetKey(street)}-`;

  return ZONES.find(
    (zone) =>
      zone.locality === city &&
      zone.streets.some((name) => key.startsWith(`${getStreetKey(name)}-`))
  );
}

/** Junta por setor, com os setores maiores primeiro, sem mudar a ordem dentro. */
export function groupBySector<Item>(
  items: readonly Item[],
  getSector: (item: Item) => string | undefined
): { name: string; items: Item[] }[] {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const name = getSector(item) ?? "Outros negócios";
    groups.set(name, [...(groups.get(name) ?? []), item]);
  }

  return [...groups]
    .map(([name, grouped]) => ({ name, items: grouped }))
    .sort((a, b) => b.items.length - a.items.length);
}
