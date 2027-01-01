import { getNeighbourInQuery, type Neighbour } from "@/lib/neighbours";
import { normalizeSearchValue } from "@/lib/search-suggestions";
import { TERRA } from "@/lib/terra";

const LINKING_WORDS = new Set(
  "a o as os e de da do das dos em na no nas nos ao".split(" ")
);

/**
 * Tira o nome da terra e a preposição antes dele: todos os negócios são de cá,
 * por isso só traz resultados de outras áreas. Sem outra palavra, fica tudo.
 */
export function removePlaceName(
  query: string,
  place: string = TERRA.shortName
): string {
  const words = query.trim().split(/\s+/);
  const placeWords = place.split(/\s+/).map(normalizeSearchValue);
  const kept: string[] = [];

  for (let index = 0; index < words.length; index += 1) {
    const isPlace = placeWords.every(
      (word, offset) => normalizeSearchValue(words[index + offset] ?? "") === word
    );

    if (!isPlace) {
      kept.push(words[index]);
      continue;
    }

    if (LINKING_WORDS.has(normalizeSearchValue(kept.at(-1) ?? ""))) kept.pop();
    index += placeWords.length - 1;
  }

  const hasOtherWord = kept.some((word) => {
    const value = normalizeSearchValue(word);
    return value && !LINKING_WORDS.has(value);
  });

  return (hasOtherWord ? kept : words).join(" ");
}

function singularizeWord(word: string): string {
  if (word.length < 4) return word;
  if (/[oa]es$/.test(word)) return word.replace(/[oa]es$/, "ao");
  if (/[aeo]is$/.test(word) && word.length > 4) return word.replace(/is$/, "l");
  if (/ns$/.test(word)) return word.replace(/ns$/, "m");
  if (/(r|z|es)es$/.test(word)) return word.slice(0, -2);
  if (/[^is]s$/.test(word)) return word.slice(0, -1);
  return word;
}

/** Sem acentos nem maiúsculas, que a pesquisa também ignora. */
export function toSingular(query: string): string {
  return normalizeText(query).split(/\s+/).map(singularizeWord).join(" ");
}

function normalizeText(value: string): string {
  return value
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-PT");
}

type SearchRow = {
  id: string;
  category_name: string | null;
  relevance: number;
  match_type: string;
};

/**
 * Pesquisa o que foi escrito e o singular, e junta os resultados sem repetir.
 * O nome exato de uma categoria («Restaurantes») mostra só essa categoria.
 * O texto completo serve só para os negócios que têm a terra no nome.
 */
export async function searchQueryVariants<Row extends SearchRow>(
  query: string,
  search: (query: string) => Promise<Row[]>
): Promise<Row[]> {
  const typed = removePlaceName(query);
  const singular = toSingular(typed);
  const full = query.trim().split(/\s+/).join(" ");

  const [typedRows, singularRows, fullRows] = await Promise.all([
    search(typed),
    singular === normalizeText(typed) ? [] : search(singular),
    full === typed ? [] : search(full)
  ]);

  const isCategoryName =
    typedRows.length > 0 &&
    typedRows.every(
      (row) => normalizeText(row.category_name ?? "") === normalizeText(typed)
    );

  const rows = new Map<string, Row>();

  for (const row of [
    ...typedRows,
    ...(isCategoryName ? [] : singularRows),
    ...fullRows.filter((row) => row.match_type === "business_name")
  ]) {
    const current = rows.get(row.id);
    if (!current || row.relevance > current.relevance) rows.set(row.id, row);
  }

  return [...rows.values()];
}

/**
 * «restaurantes em Alcochete» dá «restaurantes» e o concelho vizinho.
 * Só com o nome da terra, `rest` fica vazio.
 */
export function splitNeighbourQuery(query: string): {
  neighbour?: Neighbour;
  rest: string;
} {
  const neighbour = getNeighbourInQuery(query);
  if (!neighbour) return { rest: query.trim() };

  const places = [neighbour.name, ...neighbour.localities];
  let rest = query;
  for (const place of places) rest = removePlaceName(rest, place);

  return { neighbour, rest: getNeighbourInQuery(rest) ? "" : rest };
}

/** Primeiro quem tem morada lá e depois quem lá presta serviços; o resto sai. */
export function keepInNeighbour<Row extends { id: string; city: string | null }>(
  rows: Row[],
  neighbour: Neighbour,
  servingIds: ReadonlySet<string>
): Row[] {
  const isLocated = (row: Row) =>
    row.city !== null && neighbour.localities.includes(row.city);

  return [
    ...rows.filter(isLocated),
    ...rows.filter((row) => !isLocated(row) && servingIds.has(row.id))
  ];
}
