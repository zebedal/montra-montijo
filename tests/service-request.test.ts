import assert from "node:assert/strict";
import test from "node:test";

import type { BusinessPlan } from "../lib/business-plan";
import {
  buildServiceRequestEmail,
  buildServiceRequestFollowUpEmail
} from "../lib/emails/service-request";
import { categoryIcons } from "../lib/category-icons";
import {
  getOpenServices,
  getRecipientOptions,
  getRequestRecipients,
  isServiceOpen
} from "../lib/service-request-routing";
import { getDetailOptions, getRequestTitle, toggleDetail } from "../lib/service-request-details";
import { getTextErrors, hasLink, isHealthRequest } from "../lib/service-request-filter";
import { canSeePhone, getReceivedStatus, summarizeRecipients } from "../lib/service-request-tracking";
import {
  EMPTY_SERVICE_REQUEST,
  getAllowedStep,
  getStepErrors,
  areServiceRequestsEnabled,
  isServiceRequestTest,
  parseRequestPhone,
  parseServiceRequestDraft,
  REQUEST_SERVICES,
  suggestServices
} from "../lib/service-request";

const businesses = ["a", "b"].map((id) => ({
  id,
  name: id,
  slug: id,
  locality: "Montijo",
  phone: null,
  canReceive: true
}));

const complete = {
  description: "Preciso de pintar a sala",
  service: "pintura",
  locality: "Montijo",
  timing: "this_month",
  name: "Ana",
  phone: "912 345 678",
  email: "",
  photo: "",
  details: "",
  callTime: "any",
  contactMode: "call"
};

test("os pedidos só abrem ao público com o interruptor ligado", () => {
  const production = { VERCEL_ENV: "production", NODE_ENV: "production" };
  const preview = { VERCEL_ENV: "preview", NODE_ENV: "production" };
  assert.ok(!areServiceRequestsEnabled(production));
  assert.ok(!areServiceRequestsEnabled({ ...production, SERVICE_REQUESTS_ENABLED: "1" }));
  assert.ok(areServiceRequestsEnabled({ ...production, SERVICE_REQUESTS_ENABLED: "true" }));
  assert.ok(!areServiceRequestsEnabled({ NODE_ENV: "production" }));
  assert.ok(areServiceRequestsEnabled(preview));
  // Em develop são sempre de experiência, mesmo com o interruptor ligado.
  assert.ok(isServiceRequestTest({ ...preview, SERVICE_REQUESTS_ENABLED: "true" }));
  assert.ok(!isServiceRequestTest({ ...production, SERVICE_REQUESTS_ENABLED: "true" }));
});

test("só se convida a pedir serviços com quem os receba", () => {
  const business = { id: "a", name: "A", slug: "a", locality: "Montijo", phone: null };
  const open = getOpenServices({
    pintura: [{ ...business, canReceive: false }],
    limpezas: [{ ...business, canReceive: true }]
  });
  assert.deepEqual(open.map(({ slug }) => slug), ["limpezas"]);
});

test("o texto livre sugere o serviço certo", () => {
  const cases: [string, string][] = [
    ["Preciso de pintar a sala", "pintura"],
    ["A sanita está entupida", "canalizacao"],
    ["Fiquei sem luz na cozinha", "eletricidade"],
    ["o carro faz barulho a travar", "oficinas"],
    ["Limpar o quintal", "limpezas"],
    ["Ecrã do telemóvel partido", "informatica-telemoveis"],
    ["Arranjar a máquina de lavar", "eletrodomesticos"],
    ["Limpar o ar-condicionado", "ar-condicionado"],
    ["Mudança de óleo", "oficinas"],
    ["Perdi as chaves de casa", "serralharia-chaves"],
    ["Arranjar a torneira", "canalizacao"],
    ["Alguém para passear a cadela", "animais"],
    ["Preciso de uma ama para o meu filho", "apoio-idosos-criancas"],
    ["Quem passa a ferro? Procuro engomadoria", "engomar-lavandaria"],
    ["Instalar um painel solar", "eletricidade"],
    ["Pintura para amanhã", "pintura"],
    ["Procuro o pintor mais barato", "pintura"]
  ];
  cases.forEach(([text, slug]) =>
    assert.equal(suggestServices(text)[0]?.slug, slug, text)
  );
  assert.deepEqual(suggestServices("bom dia"), []);
  assert.deepEqual(suggestServices(" !? "), []);
});

test("cada tipo de serviço tem ícone e o exemplo sugere-o", () => {
  REQUEST_SERVICES.forEach(({ slug, example, keywords }) => {
    assert.ok(categoryIcons[slug], slug);
    if (keywords.length > 0 && slug !== "apoio-idosos-criancas") {
      assert.equal(suggestServices(example)[0]?.slug, slug, example);
    }
  });
  const slugs = REQUEST_SERVICES.map(({ slug }) => slug);
  assert.equal(new Set(slugs).size, slugs.length);
});

test("os pedidos de saúde são encaminhados para fora do formulário", () => {
  assert.ok(isHealthRequest("Procuro uma fisioterapeuta"));
  assert.ok(!isHealthRequest("Preciso de um mecânico"));
});

test("o telefone é obrigatório e o email facultativo", () => {
  assert.equal(parseRequestPhone("+351 912345678"), "912 345 678");
  ["", "91234567", "123456789", "ana@example.com", "912345678 ana"].forEach(
    (value) => assert.equal(parseRequestPhone(value), null, value)
  );
  assert.deepEqual(getStepErrors(4, { ...complete, email: "" }), {});
  assert.deepEqual(getStepErrors(4, { ...complete, email: " ana@example.com " }), {});
  assert.deepEqual(Object.keys(getStepErrors(4, { ...complete, email: "ana@" })), ["email"]);
});

test("um serviço abre com um negócio com dono", () => {
  const [a, b] = businesses;
  const ownerless = { ...b, canReceive: false };
  assert.ok(isServiceOpen([a, ownerless]));
  assert.ok(!isServiceOpen([ownerless]));
  assert.ok(!isServiceOpen([]));
});

test("o pedido segue para todos os que têm dono", () => {
  const ownerless = { ...businesses[0], id: "x", canReceive: false };
  assert.deepEqual(
    getRecipientOptions([...businesses, ownerless]),
    businesses
  );
});

test("para escolher entre interessados, o email é obrigatório", () => {
  const choosing = { ...complete, contactMode: "choose" };
  assert.deepEqual(Object.keys(getStepErrors(4, choosing)), ["email"]);
  assert.deepEqual(getStepErrors(4, { ...choosing, email: "ana@example.com" }), {});
});

test("sem ser escolhido, o negócio não vê o telefone", () => {
  assert.equal(canSeePhone("choose", { hasSeenContact: true }), false);
  assert.equal(canSeePhone("choose", { hasSeenContact: false, isChosen: true }), true);
  assert.equal(canSeePhone("call", { hasSeenContact: false }), false);
  assert.equal(canSeePhone("call", { hasSeenContact: true }), true);
});

test("só aceita fotografias preparadas pelo browser", () => {
  const photo = (value: string) => Object.keys(getStepErrors(1, { ...complete, photo: value }));
  assert.deepEqual(photo("data:image/jpeg;base64,AAAA"), []);
  assert.deepEqual(photo("https://example.com/x.jpg"), ["photo"]);
});

test("a pessoa só vê o nome de quem a vai contactar", () => {
  const summary = summarizeRecipients([
    { id: "A", slug: "x", name: "A", hasSeenContact: true, response: "will_contact" },
    { id: "B", slug: "x", name: "B", hasSeenContact: true, response: null },
    { id: "C", slug: "x", name: "C", hasSeenContact: false, response: "declined" },
    { id: "D", slug: "x", name: "D", hasSeenContact: false, response: null }
  ]);
  assert.deepEqual(summary, {
    sent: 4,
    seen: 3,
    contacting: ["A"],
    interested: [],
    allDeclined: false
  });
  assert.equal(summarizeRecipients([]).allDeclined, false);
});

test("não se salta um passo com dados em falta", () => {
  assert.equal(getAllowedStep(3, EMPTY_SERVICE_REQUEST), 1);
  assert.equal(getAllowedStep(3, { ...complete, locality: "" }), 2);
  assert.equal(getAllowedStep(9, complete), 4);
  assert.equal(getAllowedStep(Number.NaN, complete), 1);
  assert.deepEqual(Object.keys(getStepErrors(4, { ...complete, phone: "x" })), [
    "phone"
  ]);
});

test("um rascunho estragado não parte o formulário", () => {
  assert.equal(parseServiceRequestDraft("{"), null);
  assert.equal(parseServiceRequestDraft("null"), null);
  assert.deepEqual(parseServiceRequestDraft('{"name":"Ana","phone":5}'), {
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

test("basta escolher o serviço para continuar", () => {
  const picked = { ...complete, description: "" };
  assert.deepEqual(getStepErrors(1, picked), {});
  assert.deepEqual(Object.keys(getStepErrors(1, { ...picked, service: "" })), ["service"]);
  assert.deepEqual(Object.keys(getStepErrors(1, { ...picked, service: "outro" })), ["description"]);
});

test("as opções rápidas escolhem uma por linha e dão nome ao pedido", () => {
  REQUEST_SERVICES.forEach(({ slug }) => {
    const options = getDetailOptions(slug).flat();
    assert.equal(new Set(options).size, options.length, slug);
    assert.ok(options.every((option) => !option.includes(",")), slug);
  });
  const weekly = toggleDetail("limpezas", "", "Todas as semanas");
  const both = toggleDetail("limpezas", weekly, "Casa");
  assert.equal(both, "Casa, Todas as semanas");
  assert.equal(toggleDetail("limpezas", both, "Loja"), "Loja, Todas as semanas");
  assert.equal(toggleDetail("limpezas", both, "Casa"), "Todas as semanas");
  const request = { service: "limpezas", description: " ", details: both };
  assert.equal(getRequestTitle(request), "Casa, todas as semanas");
  assert.equal(getRequestTitle({ ...request, details: "" }), "Limpezas");
});

test("o texto que não pode seguir é explicado a quem escreve", () => {
  const error = (description: string) => getTextErrors({ name: "Ana", description }).description;
  REQUEST_SERVICES.forEach(({ example }) => assert.equal(error(example), undefined, example));
  [
    "",
    "Sala com 25 m2, até 1.500 euros",
    "Pode ser dia 12-01-2027 às 10:30",
    "Tenho 2 quartos.Preciso de pintar",
    "Somos uma empresa e precisamos de limpezas",
    "Folhetos com as promoções da loja",
    "Uma consulta com um advogado"
  ].forEach((text) => assert.equal(error(text), undefined, text));
  assert.match(error("Visite www.exemplo.pt") ?? "", /link/);
  assert.match(error("Veja exemplo.com") ?? "", /link/);
  assert.match(error("Ligue 912 345 678") ?? "", /telefone/);
  assert.match(error("Escreva para ana@example.com") ?? "", /email/);
  assert.match(error("Prestamos serviços de limpeza") ?? "", /anúncio/);
  assert.match(error("Preciso de um dentista") ?? "", /saúde/);
  assert.ok(hasLink("Veja em https://exemplo.pt"));

  const withLink = { ...complete, description: "Pintar, ver www.exemplo.pt" };
  assert.deepEqual(Object.keys(getStepErrors(1, withLink)), ["description"]);
  assert.equal(getAllowedStep(4, withLink), 1);
  assert.deepEqual(Object.keys(getStepErrors(4, { ...complete, name: "Ana 912 345 678" })), ["name"]);
});

test("o negócio vê o estado de cada pedido recebido", () => {
  const business = { id: "A", slug: "x", name: "A", hasSeenContact: false, response: null };
  assert.equal(getReceivedStatus("call", business).label, "Novo");
  assert.equal(getReceivedStatus("call", { ...business, hasSeenContact: true }).label, "Falta responder");
  assert.equal(getReceivedStatus("choose", { ...business, response: "interested" }).needsAnswer, false);
  assert.equal(getReceivedStatus("choose", { ...business, response: "interested", isChosen: true }).label, "Já pode ligar");
  assert.equal(getReceivedStatus("call", business, true).needsAnswer, false);
});

test("os emails protegem o que a pessoa escreveu", () => {
  const request = { ...complete, description: "<script>x</script>", name: "<b>Ana</b>" };
  const email = buildServiceRequestEmail(request, "Tintas & Filhos", "https://example.com/n");
  assert.ok(!email.html.includes("<script>"));
  assert.ok(!email.html.includes("<b>Ana"));
  assert.ok(!email.html.replace(/\D/g, "").includes("912345678"), "sem telefone");
  assert.ok(email.html.includes("https://example.com/n"));

  const followUp = buildServiceRequestFollowUpEmail(request, [
    { name: "A & B", phone: "212 345 678" }
  ], "https://example.com/p");
  assert.ok(!followUp.html.includes("<script>"));
  assert.ok(followUp.html.includes("tel:212345678"));
});
