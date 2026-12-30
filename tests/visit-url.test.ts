import assert from "node:assert/strict";
import test from "node:test";

import { getTrackableVisitUrl } from "../lib/analytics/visit-url";

const site = "https://www.montramontijo.pt";

test("mantém a página e a origem da campanha", () => {
  assert.equal(
    getTrackableVisitUrl(`${site}/negocio/cafe?utm_source=instagram&ref=bio`),
    `${site}/negocio/cafe?ref=bio&utm_source=instagram`
  );
});

test("remove tokens, sessões de pagamento, pesquisas e fragmentos", () => {
  assert.equal(
    getTrackableVisitUrl(
      `${site}/criar-negocio/publicacao?session_id=abc&token=def&query=ghi#access_token=jkl`
    ),
    `${site}/criar-negocio/publicacao`
  );
});

test("não conta as áreas privadas", () => {
  assert.equal(getTrackableVisitUrl(`${site}/admin/reivindicacoes`), null);
  assert.equal(getTrackableVisitUrl(`${site}/area-cliente`), null);
  assert.equal(
    getTrackableVisitUrl(`${site}/area-cliente/negocio/123/editar`),
    null
  );
});

test("não confunde páginas públicas com áreas privadas", () => {
  assert.equal(
    getTrackableVisitUrl(`${site}/administradores`),
    `${site}/administradores`
  );
});

test("ignora endereços inválidos", () => {
  assert.equal(getTrackableVisitUrl("inválido"), null);
});
