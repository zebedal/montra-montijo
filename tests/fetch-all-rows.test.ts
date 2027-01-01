import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { fetchAllRows } from "../lib/fetch-all-rows";

const LIMIT = 1000;

/** Imita o Supabase, que nunca devolve mais de 1000 linhas por pedido. */
const fetchFrom = (total: number) => async (from: number, to: number) => ({
  data: Array.from({ length: total }, (_, index) => index).slice(
    from,
    Math.min(to + 1, from + LIMIT)
  ),
  error: null
});

test("lê todas as linhas, mesmo acima do limite de 1000", async () => {
  for (const total of [0, 999, 1000, 1001, 2500]) {
    const { data, error } = await fetchAllRows(fetchFrom(total));

    assert.equal(error, null);
    assert.equal(data.length, total);
    assert.equal(new Set(data).size, total);
  }
});

test("um erro a meio não passa por uma lista completa", async () => {
  const { error } = await fetchAllRows(async (from, to) =>
    from === 0 ? fetchFrom(2500)(from, to) : { data: null, error: "falhou" }
  );

  assert.equal(error, "falhou");
});

test("o sitemap e o mapa leem os negócios por páginas, com ordem fixa", () => {
  for (const path of ["app/sitemap.ts", "lib/queries/getNearbyBusinesses.ts"]) {
    assert.match(
      readFileSync(path, "utf8"),
      /fetchAllRows\(\(from, to\) =>\s+supabase(?:Admin)?\s+\.from\("businesses"\)[\s\S]*?\.order\("id"\)\s+\.range\(from, to\)/,
      path
    );
  }
});
