import assert from "node:assert/strict";
import test from "node:test";

import {
  getBusinessDescription,
  getCategoryDescription,
  getCategorySearchTitle,
  getSectorSearchTitle
} from "../lib/search-titles";

test("usa as palavras que as pessoas pesquisam e, sem elas, o nome", () => {
  assert.equal(
    getCategorySearchTitle("lavandarias", "Lavandarias"),
    "Lavandarias self-service e engomadorias no Montijo"
  );
  assert.equal(
    getCategorySearchTitle("restaurantes", "Restaurantes"),
    "Restaurantes no Montijo"
  );
  assert.equal(
    getSectorSearchTitle("comercio", "Comércio"),
    "Lojas e comércio no Montijo"
  );
});

test("a descrição da categoria mostra nomes reais", () => {
  const end = "Veja contactos, moradas e horários na Montra Montijo.";

  assert.equal(
    getCategoryDescription("Talhos no Montijo", ["A", "B ", "C", "D", "E"]),
    `Talhos no Montijo: A, B, C e mais 2. ${end}`
  );
  assert.equal(
    getCategoryDescription("Talhos no Montijo", ["A", "B"]),
    `Talhos no Montijo: A e B. ${end}`
  );
  assert.equal(
    getCategoryDescription("Talhos no Montijo", ["A"]),
    `Talhos no Montijo: A. ${end}`
  );
  assert.equal(
    getCategoryDescription("Talhos no Montijo", []),
    `Talhos no Montijo. ${end}`
  );
});

test("completa descrições curtas e corta as longas", () => {
  assert.equal(
    getBusinessDescription({
      businessName: "Exemplo",
      description: "Serviços de canalização"
    }),
    "Serviços de canalização. Veja os contactos e outras informações na Montra Montijo."
  );
  assert.equal(
    getBusinessDescription({ businessName: "Exemplo", categoryName: "Talhos" }),
    "Exemplo no Montijo. Categoria: Talhos. Veja os contactos e outras informações na Montra Montijo."
  );

  const long = getBusinessDescription({
    businessName: "Exemplo",
    description: "palavra ".repeat(40)
  });

  assert.ok(long.length <= 155);
  assert.ok(long.endsWith("..."));
});
