import assert from "node:assert/strict";
import test from "node:test";

import type { BusinessPlan } from "../lib/business-plan";
import {
  buildServiceRequestEmail,
  buildServiceRequestFollowUpEmail
} from "../lib/emails/service-request";
import { getRequestRecipients } from "../lib/service-request-routing";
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

test("no lançamento, todos os negócios com dono recebem ao mesmo tempo", () => {
  const business = (user_id: string | null, plan: BusinessPlan, is_visible = true) => ({
    user_id,
    plan,
    is_visible
  });
  const businesses = [
    business("a", "free"),
    business("b", "premium"),
    business("admin", "free"),
    business(null, "free"),
    business("c", "featured", false)
  ];

  const now = getRequestRecipients(businesses, "admin");
  assert.deepEqual(now.map((item) => item.business.user_id), ["a", "b"]);
  assert.ok(now.every((item) => item.delayHours === 0));

  const later = getRequestRecipients(businesses, "admin", {
    premium: 0,
    featured: 0,
    free: 24
  });
  assert.deepEqual(later.map((item) => item.business.user_id), ["b", "a"]);
});

test("os emails protegem o que a pessoa escreveu", () => {
  const request = { ...complete, description: "<script>x</script>", name: "<b>Ana</b>" };
  const email = buildServiceRequestEmail(request, "Tintas & Filhos");
  assert.ok(!email.html.includes("<script>"));
  assert.ok(!email.html.includes("<b>Ana"));
  assert.ok(email.html.includes("tel:+351912345678"));

  const followUp = buildServiceRequestFollowUpEmail(request, [
    { name: "A & B", phone: "212 345 678" }
  ]);
  assert.ok(!followUp.html.includes("<script>"));
  assert.ok(followUp.html.includes("tel:212345678"));
});
