import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import { addDaysToDate, getLisbonDate } from "../lib/lisbon-date";
import {
  addUser,
  ADMIN_ID,
  db,
  emails,
  failNextEmail,
  files,
  jsonRequest,
  loadModule,
  reset,
  signIn,
  silenceLogs
} from "./helpers/server";

const quotes = loadModule<{ POST: (request: Request) => Promise<Response> }>(
  "app/api/quote-requests/route.ts"
);
const quote = loadModule<{
  PATCH: (
    request: Request,
    context: { params: Promise<{ id: string }> }
  ) => Promise<Response>;
}>("app/api/quote-requests/[id]/route.ts");
const campaigns = loadModule<{
  PUT: (request: Request) => Promise<Response>;
  DELETE: (request: Request) => Promise<Response>;
}>("app/api/business-campaigns/route.ts");

const OWNER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const SHOP = "00000000-0000-4000-8000-0000000000b1";
const NEIGHBOUR = "00000000-0000-4000-8000-0000000000b2";
const MISSING = "00000000-0000-4000-8000-0000000000ff";

silenceLogs();

beforeEach(() => {
  reset();
  addUser(OWNER, "dono@exemplo.pt");
  addUser(OTHER, "outra@exemplo.pt");
  addBusiness();
});

function addBusiness(changes: Record<string, unknown> = {}) {
  db.add("businesses", {
    id: SHOP,
    user_id: OWNER,
    name: "Loja",
    slug: "loja",
    plan: "premium",
    is_visible: true,
    whatsapp_phone: null,
    ...changes
  });
}

const ask = (changes: Record<string, unknown> = {}, address = "1.1.1.1") => {
  const request = jsonRequest({
    businessId: SHOP,
    name: "Ana <b>Teste</b>",
    phone: "",
    email: "ana@exemplo.pt",
    description: "Preciso de pintar uma sala.",
    locality: "Montijo",
    timing: "flexible",
    consent: true,
    website: "",
    ...changes
  });
  request.headers.set("x-forwarded-for", address);
  return quotes.POST(request);
};
const recipients = () => emails.map(({ to }) => [to].flat()[0]);

test("um pedido de orçamento chega ao dono e é confirmado a quem pediu", async () => {
  assert.equal((await ask()).status, 200);

  const [saved] = db.rows<Record<string, unknown>>("business_quote_requests");
  assert.equal(saved.owner_user_id, OWNER);
  assert.ok(saved.notification_sent_at);
  assert.ok(!JSON.stringify(saved).includes("1.1.1.1"));
  assert.deepEqual(recipients(), ["dono@exemplo.pt", "ana@exemplo.pt"]);
  assert.ok(!emails[0].html.includes("<b>Teste"));
});

test("um pedido incompleto ou de um robô não incomoda o negócio", async () => {
  assert.equal((await ask({ consent: false })).status, 400);
  assert.equal((await ask({ email: "", phone: "" })).status, 400);
  assert.equal((await ask({ website: "https://spam.exemplo" })).status, 200);

  assert.equal(db.rows("business_quote_requests").length, 0);
  assert.equal(emails.length, 0);
});

test("só se pede orçamento a um negócio visível e com dono", async () => {
  addBusiness({ id: NEIGHBOUR, slug: "escondida", is_visible: false });
  assert.equal((await ask({ businessId: NEIGHBOUR })).status, 404);
  assert.equal((await ask({ businessId: MISSING })).status, 404);

  db.reset();
  addBusiness({ user_id: ADMIN_ID });
  assert.equal((await ask()).status, 400);
  assert.equal(emails.length, 0);
});

test("se o email falhar, o pedido fica guardado", async () => {
  failNextEmail();

  assert.equal((await ask({ email: "", phone: "912345678" })).status, 200);
  const [saved] = db.rows<Record<string, unknown>>("business_quote_requests");
  assert.equal(saved.notification_sent_at, undefined);
});

test("se o pedido não ficar guardado, quem pediu fica a saber e nada sai", async () => {
  db.failNext("POST", "business_quote_requests");

  assert.equal((await ask()).status, 500);
  assert.equal(emails.length, 0);
});

test("o mesmo visitante não enche a caixa de um negócio", async () => {
  for (let index = 0; index < 3; index += 1) {
    assert.equal((await ask()).status, 200);
  }
  assert.equal((await ask()).status, 429);
  assert.equal((await ask({}, "2.2.2.2")).status, 200);
});

test("o mesmo visitante não envia pedidos a todos os negócios", async () => {
  const shops = Array.from(
    { length: 11 },
    (_, index) =>
      `00000000-0000-4000-8000-${String(index + 100).padStart(12, "0")}`
  );
  shops.forEach((id) => addBusiness({ id, slug: id }));

  const statuses: number[] = [];
  for (const businessId of shops) {
    statuses.push((await ask({ businessId })).status);
  }
  assert.deepEqual(statuses, [...Array(10).fill(200), 429]);
});

test("ninguém usa o formulário para encher o email de outra pessoa", async () => {
  for (let index = 0; index < 7; index += 1) {
    assert.equal((await ask({}, `3.3.3.${index}`)).status, 200);
  }
  assert.ok(
    recipients().filter((email) => email === "ana@exemplo.pt").length <= 5
  );
  assert.equal(db.rows("business_quote_requests").length, 7);
});

test("só o dono muda o estado de um pedido", async () => {
  await ask();
  const [saved] = db.rows<{ id: string; status: string }>(
    "business_quote_requests"
  );
  const change = (status: string, id = saved.id) =>
    quote.PATCH(jsonRequest({ status }, "PATCH"), {
      params: Promise.resolve({ id })
    });
  const current = () =>
    db.rows<{ status: string }>("business_quote_requests")[0].status;

  assert.equal((await change("contacted")).status, 401);
  signIn(OTHER);
  assert.equal((await change("contacted")).status, 404);
  signIn(OWNER);
  assert.equal((await change("inventado")).status, 400);
  assert.equal((await change("contacted", "não é um id")).status, 400);
  assert.equal((await change("contacted", MISSING)).status, 404);
  db.failNext("PATCH", "business_quote_requests");
  assert.equal((await change("contacted")).status, 500);
  assert.notEqual(current(), "contacted");

  assert.equal((await change("contacted")).status, 200);
  assert.equal((await change("contacted")).status, 200);
  assert.equal(current(), "contacted");
});

const today = getLisbonDate();
const image = (name: string, shop = SHOP) =>
  `businesses/${shop}/campaigns/${name}.webp`;
const save = (changes: Record<string, unknown> = {}) =>
  campaigns.PUT(
    jsonRequest(
      {
        campaignId: null,
        businessId: SHOP,
        type: "offer",
        title: "Dois por um",
        description: null,
        imagePath: image("a"),
        startsOn: today,
        endsOn: addDaysToDate(today, 7),
        ctaType: null,
        ctaDestination: null,
        ctaUrl: null,
        ctaMessage: null,
        isActive: true,
        ...changes
      },
      "PUT"
    )
  );
const remove = (campaignId: string, businessId = SHOP) =>
  campaigns.DELETE(jsonRequest({ campaignId, businessId }, "DELETE"));
const saved = () =>
  db.rows<{ id: string; image_path: string }>("business_campaigns");

test("só o dono de um negócio Premium gere campanhas", async () => {
  assert.equal((await save()).status, 401);
  signIn(OTHER);
  assert.equal((await save()).status, 404);
  signIn(OWNER);
  for (const plan of ["free", "featured"]) {
    db.reset();
    addBusiness({ plan });
    assert.equal((await save()).status, 403, plan);
  }
  assert.equal(saved().length, 0);
});

test("há uma só campanha ativa ou agendada, e repetir não cria outra", async () => {
  signIn(OWNER);

  assert.equal((await save()).status, 200);
  assert.equal((await save()).status, 409);
  assert.equal(saved().length, 1);
  // Guardar de novo a própria campanha não conta como outra.
  assert.equal((await save({ campaignId: saved()[0].id })).status, 200);
  assert.equal(saved().length, 1);
});

test("uma campanha mal preenchida é recusada", async () => {
  signIn(OWNER);
  for (const changes of [
    { title: "ab" },
    { startsOn: addDaysToDate(today, -1) },
    { endsOn: addDaysToDate(today, -1) },
    { ctaType: "buy", ctaDestination: "url", ctaUrl: "javascript:alert(1)" },
    { ctaType: "buy", ctaDestination: "whatsapp" },
    { ctaDestination: "url", ctaUrl: "https://exemplo.pt" }
  ]) {
    assert.equal((await save(changes)).status, 400, JSON.stringify(changes));
  }
  assert.equal(saved().length, 0);
});

test("uma campanha não pode usar nem apagar a imagem de outro negócio", async () => {
  signIn(OWNER);
  const theirs = image("a", NEIGHBOUR);
  files.add(theirs);

  assert.equal((await save({ imagePath: theirs })).status, 400);
  assert.equal(saved().length, 0);
  assert.ok(files.has(theirs));
});

test("trocar a imagem apaga a antiga só depois de guardar", async () => {
  signIn(OWNER);
  files.add(image("a"));
  files.add(image("b"));
  await save();
  const [{ id }] = saved();
  const change = () => save({ campaignId: id, imagePath: image("b") });

  db.failNext("PATCH", "business_campaigns");
  assert.equal((await change()).status, 500);
  assert.equal(files.size, 2);

  assert.equal((await change()).status, 200);
  assert.deepEqual([...files], [image("b")]);
});

test("só o dono apaga a campanha, com a imagem", async () => {
  signIn(OWNER);
  files.add(image("a"));
  await save();
  const [{ id }] = saved();

  signIn(null);
  assert.equal((await remove(id)).status, 401);
  signIn(OTHER);
  assert.equal((await remove(id)).status, 404);
  // Nem com um negócio seu: a campanha é de outro.
  addBusiness({ id: NEIGHBOUR, slug: "vizinha", user_id: OTHER });
  assert.equal((await remove(id, NEIGHBOUR)).status, 404);
  assert.equal(
    (await save({ campaignId: id, businessId: NEIGHBOUR, imagePath: image("x", NEIGHBOUR) }))
      .status,
    404
  );

  signIn(OWNER);
  db.failNext("DELETE", "business_campaigns");
  assert.equal((await remove(id)).status, 500);
  assert.equal(files.size, 1);
  assert.equal((await remove("não é um id")).status, 400);

  assert.equal((await remove(id)).status, 200);
  assert.equal(files.size, 0);
  assert.equal((await remove(id)).status, 404);
});
