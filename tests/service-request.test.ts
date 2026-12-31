import assert from "node:assert/strict";
import test from "node:test";

import {
  EMPTY_SERVICE_REQUEST,
  getAllowedStep,
  getStepErrors,
  isServiceRequestPreviewEnabled,
  parseRequestContact,
  parseServiceRequestDraft,
  suggestServices
} from "../lib/service-request";

const complete = {
  description: "Preciso de pintar a sala",
  service: "pintura",
  locality: "Montijo",
  timing: "this_month",
  name: "Ana",
  contact: "912 345 678"
};

test("os pedidos ficam escondidos no site público", () => {
  assert.equal(
    isServiceRequestPreviewEnabled({ VERCEL_ENV: "production", NODE_ENV: "production" }),
    false
  );
  assert.equal(isServiceRequestPreviewEnabled({ NODE_ENV: "production" }), false);
  assert.equal(
    isServiceRequestPreviewEnabled({ VERCEL_ENV: "preview", NODE_ENV: "production" }),
    true
  );
});

test("o texto livre sugere o serviço certo", () => {
  const cases: [string, string][] = [
    ["Preciso de pintar a sala", "pintura"],
    ["A sanita está entupida", "canalizacao"],
    ["Fiquei sem luz na cozinha", "eletricidade"],
    ["o carro faz barulho a travar", "oficinas"],
    ["Limpar o quintal", "limpezas"],
    ["Ecrã do telemóvel partido", "informatica-telemoveis"]
  ];
  cases.forEach(([text, slug]) =>
    assert.equal(suggestServices(text)[0]?.slug, slug, text)
  );
  assert.deepEqual(suggestServices("bom dia"), []);
  assert.deepEqual(suggestServices(" !? "), []);
});

test("o mesmo campo aceita telefone ou email", () => {
  assert.deepEqual(parseRequestContact("+351 912345678"), {
    type: "phone",
    value: "912 345 678"
  });
  assert.deepEqual(parseRequestContact(" Ana@Example.com "), {
    type: "email",
    value: "ana@example.com"
  });
  ["", "91234567", "123456789", "ana@", "912345678 ana"].forEach((value) =>
    assert.equal(parseRequestContact(value), null, value)
  );
});

test("não se salta um passo com dados em falta", () => {
  assert.equal(getAllowedStep(3, EMPTY_SERVICE_REQUEST), 1);
  assert.equal(getAllowedStep(3, { ...complete, locality: "" }), 2);
  assert.equal(getAllowedStep(3, complete), 3);
  assert.equal(getAllowedStep(Number.NaN, complete), 1);
  assert.deepEqual(Object.keys(getStepErrors(3, { ...complete, contact: "x" })), [
    "contact"
  ]);
});

test("um rascunho estragado não parte o formulário", () => {
  assert.equal(parseServiceRequestDraft("{"), null);
  assert.equal(parseServiceRequestDraft("null"), null);
  assert.deepEqual(parseServiceRequestDraft('{"name":"Ana","contact":5}'), {
    ...EMPTY_SERVICE_REQUEST,
    name: "Ana"
  });
});
