import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { getLegalOwner } from "../lib/legal-owner";

const filled = {
  LEGAL_OWNER_NAME: " Nome de Exemplo ",
  LEGAL_OWNER_TAX_ID: "000000000",
  LEGAL_OWNER_ADDRESS: "Rua de Exemplo, 1"
};

test("a informação legal só aparece com o nome, o NIF e a morada", () => {
  assert.deepEqual(getLegalOwner(filled), {
    name: "Nome de Exemplo",
    taxId: "000000000",
    address: "Rua de Exemplo, 1"
  });

  for (const key of Object.keys(filled)) {
    assert.equal(getLegalOwner({ ...filled, [key]: " " }), null, key);
  }
});

test("a página com a morada fica fora do Google", () => {
  const page = readFileSync("app/informacao-legal/page.tsx", "utf8");

  assert.match(page, /robots: \{ index: false/);
  assert.doesNotMatch(
    readFileSync("app/sitemap.ts", "utf8"),
    /informacao-legal/
  );
  // Bloqueada em robots.txt, o Google não lia o pedido para não a mostrar.
  assert.doesNotMatch(readFileSync("app/robots.ts", "utf8"), /informacao-legal/);
});

test("os links para as condições apontam para secções que existem", () => {
  const terms = readFileSync("app/termos-e-condicoes/page.tsx", "utf8");
  const sources = [
    "app/informacao-legal/page.tsx",
    "components/institucional/PlanTermsNotice.tsx"
  ].map((file) => readFileSync(file, "utf8"));

  for (const [, id] of sources
    .join()
    .matchAll(/termos-e-condicoes#([a-z-]+)/g)) {
    assert.ok(terms.includes(`id="${id}"`), id);
  }
});
