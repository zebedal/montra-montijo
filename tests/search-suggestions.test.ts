import assert from "node:assert/strict";
import test from "node:test";

import { matchCategories, matchSectors } from "../lib/search-suggestions";

const category = (name: string, slug: string, search_terms: string[] = []) => ({
  id: slug,
  name,
  slug,
  search_terms
});
const categories = [
  category("Restaurantes", "restaurantes", ["comida", "almoço"]),
  category("Cabeleireiros", "cabeleireiros", ["cortar cabelo", "", "--"]),
  category("Saúde", "saude", [])
];
const slugs = (query: string) =>
  matchCategories(categories, query).map(({ slug }) => slug);

test("ignora acentos e maiúsculas", () => {
  assert.deepEqual(slugs("SAUDE"), ["saude"]);
  assert.deepEqual(slugs("almoco"), ["restaurantes"]);
});

test("o nome da categoria conta mais do que os termos", () => {
  const result = matchCategories(
    [category("Outros", "outros", ["café"]), category("Cafés", "cafes")],
    "café"
  );

  assert.deepEqual(
    result.map(({ slug }) => slug),
    ["cafes", "outros"]
  );
});

test("uma pesquisa só com símbolos não corresponde a tudo", () => {
  assert.deepEqual(slugs("!!"), []);
  assert.deepEqual(matchSectors([{ name: "Saúde", slug: "saude" }], "??"), []);
});

test("termos vazios não fazem a categoria aparecer sempre", () => {
  assert.deepEqual(slugs("oficina"), []);
});
