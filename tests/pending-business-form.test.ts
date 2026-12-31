import assert from "node:assert/strict";
import test from "node:test";

import {
  parsePendingForm,
  serializePendingForm
} from "../lib/pending-business-form";
import { getCategoryComparison } from "../lib/business-plan";

const DAY = 24 * 60 * 60 * 1000;
const pending = { form: { name: "Loja" }, step: 2, hadMedia: true };

test("o formulário guardado recupera os dados e o passo", () => {
  assert.deepEqual(
    parsePendingForm(serializePendingForm(pending, 0), DAY),
    pending
  );
});

test("o formulário guardado expira ao fim de uma semana", () => {
  const saved = serializePendingForm(pending, 0);

  assert.ok(parsePendingForm(saved, 7 * DAY));
  assert.equal(parsePendingForm(saved, 7 * DAY + 1), null);
});

test("conteúdo em falta ou inválido é ignorado", () => {
  for (const value of [null, "", "{", "null", "{}", '{"savedAt":1}']) {
    assert.equal(parsePendingForm(value, 1), null);
  }
});

test("a comparação da categoria só aparece quando há com quem comparar", () => {
  assert.equal(getCategoryComparison("Barbearias", 2), null);
  assert.equal(getCategoryComparison(null, 10), null);
  assert.match(
    getCategoryComparison("Barbearias", 5) ?? "",
    /^Já há 5 negócios em Barbearias\./
  );
});
