export type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  search_terms: string[] | null;
};

const NO_MATCH = 100;

export function normalizeSearchValue(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-PT")
    .replace(/[^a-z0-9]+/g, "");
}

function getCategoryScore(category: CategoryRow, query: string): number {
  const names = [category.name, category.slug]
    .map(normalizeSearchValue)
    .filter(Boolean);
  const terms = (category.search_terms ?? [])
    .map(normalizeSearchValue)
    .filter(Boolean);

  if (names.includes(query)) return 0;
  if (names.some((name) => name.startsWith(query))) return 1;
  if (terms.includes(query)) return 2;
  if (names.some((name) => name.includes(query))) return 3;
  if (terms.some((term) => term.includes(query) || query.includes(term))) {
    return 4;
  }

  return NO_MATCH;
}

/** Uma pesquisa só com símbolos fica vazia e não pode corresponder a tudo. */
export function matchCategories(
  categories: CategoryRow[],
  query: string,
  limit = 3
) {
  const normalizedQuery = normalizeSearchValue(query);
  if (!normalizedQuery) return [];

  return categories
    .map((category) => ({
      category,
      score: getCategoryScore(category, normalizedQuery)
    }))
    .filter(({ score }) => score < NO_MATCH)
    .sort(
      (a, b) =>
        a.score - b.score ||
        a.category.name.localeCompare(b.category.name, "pt-PT")
    )
    .slice(0, limit)
    .map(({ category }) => category);
}

export function matchSectors<Sector extends { name: string; slug: string }>(
  sectors: Sector[],
  query: string,
  limit = 2
) {
  const normalizedQuery = normalizeSearchValue(query);
  if (!normalizedQuery) return [];

  return sectors
    .filter((sector) =>
      [sector.name, sector.slug]
        .map(normalizeSearchValue)
        .some(
          (value) =>
            value &&
            (value.includes(normalizedQuery) || normalizedQuery.includes(value))
        )
    )
    .slice(0, limit);
}
