import assert from "node:assert/strict";
import test from "node:test";

import {
  removePlaceName,
  searchQueryVariants,
  toSingular
} from "../lib/search-query";
import { TERRA } from "../lib/terra";

const place = TERRA.shortName;

test("ignora o nome da terra quando há outra palavra", () => {
  assert.equal(removePlaceName(`canalizador ${place}`), "canalizador");
  assert.equal(
    removePlaceName(`canalizador ${TERRA.in.toUpperCase()}`),
    "canalizador"
  );
  assert.equal(removePlaceName(`${place} padel`), "padel");
  assert.equal(removePlaceName("café  central"), "café central");
  assert.equal(removePlaceName("hotel em Vila Nova", "Vila Nova"), "hotel");
  assert.equal(removePlaceName("hotel em Vila Real", "Vila Nova"), "hotel em Vila Real");
});

test("mantém o nome da terra quando é a única palavra", () => {
  assert.equal(removePlaceName(place), place);
  assert.equal(removePlaceName(TERRA.in), TERRA.in);
});

test("passa os plurais para o singular", () => {
  const words = {
    canalizadores: "canalizador",
    eletricistas: "eletricista",
    reparações: "reparacao",
    animais: "animal",
    hotéis: "hotel",
    viagens: "viagem",
    pneus: "pneu",
    "clínicas dentárias": "clinica dentaria",
    gás: "gas",
    ténis: "tenis",
    canalizador: "canalizador"
  };

  for (const [plural, singular] of Object.entries(words)) {
    assert.equal(toSingular(plural), singular);
  }
});

// Imita a função SQL: qualquer palavra da pesquisa pode corresponder.
const businesses = [
  { id: "electro", name: "electro canalizadora", category: "Canalização", terms: "canalizador" },
  { id: "rd", name: "rd desentupimentos", category: "Canalização", terms: "canalizador" },
  { id: "farmacia", name: `farmacia ${place.toLowerCase()} centro`, category: "Farmácias", terms: "farmacia" },
  { id: "gilson", name: "restaurante gilson", category: "Restaurantes", terms: "restaurante restaurantes" },
  { id: "takeaway", name: "take away com restaurante", category: "Takeaway", terms: "" }
];

async function search(query: string) {
  const text = query.toLowerCase();
  const category = businesses.some((b) => b.category.toLowerCase() === text);

  return businesses
    .filter((b) => !category || b.category.toLowerCase() === text)
    .map((b) => {
      const full = `${b.name} ${b.terms} ${place.toLowerCase()}`;
      return {
        id: b.id,
        category_name: b.category,
        match_type: b.name.includes(text) ? "business_name" : "partial",
        relevance:
          (b.name.includes(text) ? 90 : 0) +
          text.split(" ").filter((word) => full.includes(word)).length * 10
      };
    })
    .filter((row) => row.relevance > 0);
}

const ids = async (query: string) =>
  (await searchQueryVariants(query, search)).map(({ id }) => id).sort();

test("singular, plural e nome da terra dão os mesmos negócios", async () => {
  for (const query of [
    "canalizador",
    "canalizadores",
    `canalizador ${place}`,
    `canalizadores ${place}`
  ]) {
    assert.deepEqual(await ids(query), ["electro", "rd"], query);
  }
});

test("o nome exato de uma categoria mostra só essa categoria", async () => {
  assert.deepEqual(await ids("restaurantes"), ["gilson"]);
  assert.deepEqual(await ids("restaurante"), ["gilson", "takeaway"]);
});

test("encontra o negócio que tem a terra no meio do nome", async () => {
  const rows = await searchQueryVariants(`farmacia ${place} centro`, search);

  assert.equal(rows.find(({ id }) => id === "farmacia")?.match_type, "business_name");
});
