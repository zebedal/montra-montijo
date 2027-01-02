import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import {
  addEmailLink,
  addUser,
  ADMIN_ID,
  db,
  emails,
  getAppMetadata,
  getRequest,
  jsonRequest,
  loadModule,
  mockSite,
  reset,
  signIn,
  silenceLogs
} from "./helpers/server";

type Get = { GET: (request: Request) => Promise<Response> };
type Post = { POST: (request: Request) => Promise<Response> };

const geocode = loadModule<Post>("app/api/geocode-address/route.ts");
const appInterest = loadModule<Post>("app/api/app-interest/route.ts");
const suggestions = loadModule<Get>("app/api/search/suggestions/route.ts");
const existing = loadModule<Get>("app/api/businesses/check-existing/route.ts");
const invoicing = loadModule<{ POST: () => Promise<Response> }>(
  "app/api/admin/invoicing-check/route.ts"
);
const primaryCta = loadModule<{
  PUT: (
    request: Request,
    context: { params: Promise<{ id: string }> }
  ) => Promise<Response>;
}>("app/api/businesses/[id]/primary-cta/route.ts");
const preferences = loadModule<Post>(
  "app/api/email-preferences/monthly-reports/route.ts"
);
const unsubscribe = loadModule<Post>(
  "app/api/email-preferences/monthly-reports/unsubscribe/route.ts"
);
const callback = loadModule<Get>("app/auth/callback/route.ts");
const android = loadModule<{ GET: () => Response }>(
  "app/.well-known/assetlinks.json/route.ts"
);
const apple = loadModule<{ GET: () => Response }>(
  "app/.well-known/apple-app-site-association/route.ts"
);
const { createMonthlyReportUnsubscribeToken } = loadModule<{
  createMonthlyReportUnsubscribeToken: (userId: string) => string;
}>("lib/resend/monthlyReportPreferences.ts");
const { TERRA } = loadModule<{
  TERRA: {
    name: string;
    appInterestSegmentId: string | null;
    mobileApp: { androidFingerprints: string[]; appleTeamId: string };
  };
}>("lib/terra.ts");

const OWNER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const DELETED = "00000000-0000-4000-8000-0000000000ff";
const MAP = "https://nominatim.openstreetmap.org";
const RESEND = "https://api.resend.com";
const UNSUBSCRIBED = "monthly_business_reports_unsubscribed";

silenceLogs();

beforeEach(() => {
  reset();
  addUser(OWNER, "dono@exemplo.pt", { provider: "email" });
  addUser(OTHER, "outra@exemplo.pt");
});

test("a morada é procurada no mapa e devolvida como foi escrita", async () => {
  const asked: string[] = [];
  let found = true;
  mockSite(MAP, (request) => {
    asked.push(new URL(request.url).searchParams.get("q")!);
    return Response.json(
      found ? [{ lat: "38.70", lon: "-8.97", display_name: "Rua" }] : []
    );
  });
  const address = {
    street: "Rua Direita",
    number: "12, loja B",
    postalCode: "2870-100",
    city: TERRA.name
  };
  const find = (changes = {}) =>
    geocode.POST(jsonRequest({ ...address, ...changes }));

  const response = await find();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    latitude: 38.7,
    longitude: -8.97,
    displayName: `Rua Direita 12, loja B, 2870-100, ${TERRA.name}`
  });
  assert.match(asked[0], /^Rua Direita 12,/);

  asked.length = 0;
  for (const changes of [
    { street: " " },
    { postalCode: "2870" },
    { city: "Lua" }
  ]) {
    assert.equal((await find(changes)).status, 400);
  }
  assert.deepEqual(asked, []);

  found = false;
  assert.equal((await find()).status, 404);
  mockSite(MAP, () => new Response("em baixo", { status: 503 }));
  assert.equal((await find()).status, 502);
});

test(
  "o interesse na app fica guardado, e um robô não entra na lista",
  { skip: !TERRA.appInterestSegmentId },
  async () => {
    const saved: unknown[] = [];
    mockSite(RESEND, async (request) => {
      saved.push(await request.json());
      return Response.json({ id: "contacto" });
    });
    const send = (body: unknown) => appInterest.POST(jsonRequest(body));

    assert.equal((await send({ email: "não é email" })).status, 400);
    assert.equal(
      (await send({ email: "ana@exemplo.pt", website: "spam" })).status,
      200
    );
    assert.equal(saved.length, 0);
    assert.equal((await send({ email: "ana@exemplo.pt" })).status, 200);
    assert.equal(saved.length, 1);
    assert.equal(emails.length, 0);

    mockSite(RESEND, () =>
      Response.json({ name: "erro", message: "falha" }, { status: 500 })
    );
    assert.equal((await send({ email: "ana@exemplo.pt" })).status, 502);
  }
);

function addSearchResult(id: string, changes: Record<string, unknown> = {}) {
  db.add("businesses", { id, is_visible: true, user_id: OWNER, ...changes });
  return {
    id,
    name: `Padaria ${id}`,
    slug: id,
    description: null,
    logo_url: null,
    city: TERRA.name,
    plan: "free",
    category_id: "padarias",
    category_name: "Padarias",
    category_slug: "padarias",
    relevance: 1,
    match_type: "business_name",
    ...changes
  };
}

test("as sugestões juntam categorias e negócios, sem mostrar os escondidos", async () => {
  const rows = [
    addSearchResult("central"),
    addSearchResult("escondida", { is_visible: false })
  ];
  db.functions.search_businesses = () => rows;
  db.add("categories", {
    id: "padarias",
    name: "Padarias",
    slug: "padarias",
    search_terms: []
  });
  const search = async (query: string) => {
    const response = await suggestions.GET(
      getRequest(`/api?query=${encodeURIComponent(query)}`)
    );
    const body = await response.json();
    return {
      status: response.status,
      slugs: body.suggestions.map(({ slug }: { slug: string }) => slug)
    };
  };

  assert.deepEqual(await search("padaria"), {
    status: 200,
    slugs: ["padarias", "central"]
  });
  assert.deepEqual((await search("p")).slugs, []);
  assert.deepEqual((await search("!!")).slugs, []);
  db.failNext("GET", "categories");
  assert.deepEqual(await search("padaria"), { status: 500, slugs: [] });
});

test("ao criar um negócio, só se avisa dos parecidos na mesma categoria", async () => {
  const rows = [
    addSearchResult("central"),
    addSearchResult("café", { category_id: "cafes" })
  ];
  db.functions.search_businesses = () => rows;
  const check = async (query: string) => {
    const response = await existing.GET(getRequest(`/api?${query}`));
    assert.equal(response.status, 200);
    const { matches } = await response.json();
    return matches.map(({ id }: { id: string }) => id);
  };

  assert.deepEqual(await check("name=padaria&categoryId=padarias"), [
    "central"
  ]);
  assert.deepEqual(await check("name=pa&categoryId=padarias"), []);
  assert.deepEqual(await check("name=padaria"), []);
});

test("só a administração testa a faturação, e o rascunho é sempre apagado", async (context) => {
  assert.equal((await invoicing.POST()).status, 401);
  signIn(OWNER);
  assert.equal((await invoicing.POST()).status, 403);
  signIn(ADMIN_ID);
  assert.equal((await invoicing.POST()).status, 409);

  process.env.INVOICEXPRESS_ACCOUNT = "testes";
  process.env.INVOICEXPRESS_API_KEY = "chave-secreta";
  context.after(() => {
    delete process.env.INVOICEXPRESS_ACCOUNT;
    delete process.env.INVOICEXPRESS_API_KEY;
  });
  const states: unknown[] = [];
  mockSite("https://testes.app.invoicexpress.com", async (request) => {
    if (request.method === "PUT") {
      states.push((await request.json()).invoice.state);
      return new Response("");
    }
    return Response.json({
      invoice_receipt: { id: 7, status: "draft", total: 4.99, taxes: 0 }
    });
  });
  assert.equal((await (await invoicing.POST()).json()).ok, true);
  assert.deepEqual(states, ["deleted"]);

  mockSite("https://testes.app.invoicexpress.com", () => {
    return new Response("recusado", { status: 401 });
  });
  const failed = await invoicing.POST();
  assert.equal(failed.status, 502);
  assert.ok(!(await failed.text()).includes("chave-secreta"));
});

test("o botão próprio é só para o dono com plano pago, e com um link seguro", async () => {
  const button = {
    enabled: true,
    type: "book_table",
    destination: "url",
    url: "https://exemplo.pt/marcar",
    message: "não usada"
  };
  const addBusiness = (plan: string) =>
    db.add("businesses", {
      id: "loja",
      user_id: OWNER,
      plan,
      whatsapp_phone: null
    });
  const save = (changes: Record<string, unknown> = {}) =>
    primaryCta.PUT(jsonRequest({ ...button, ...changes }, "PUT"), {
      params: Promise.resolve({ id: "loja" })
    });
  const business = () => db.rows<Record<string, unknown>>("businesses")[0];

  addBusiness("featured");
  assert.equal((await save()).status, 401);
  signIn(OTHER);
  assert.equal((await save()).status, 404);
  signIn(OWNER);
  for (const changes of [
    { url: "javascript:alert(1)" },
    { url: null },
    { type: null },
    { destination: null },
    { destination: "whatsapp" }
  ]) {
    assert.equal((await save(changes)).status, 400, JSON.stringify(changes));
  }
  db.failNext("PATCH", "businesses");
  assert.equal((await save()).status, 500);
  assert.equal(business().primary_cta_enabled, undefined);

  assert.equal((await save()).status, 200);
  assert.equal(business().primary_cta_url, button.url);
  assert.equal(business().primary_cta_message, null);

  db.reset();
  addBusiness("free");
  assert.equal((await save()).status, 403);
});

test("quem tem sessão liga e desliga os relatórios, sem perder outros dados", async () => {
  const change = (body: unknown) => preferences.POST(jsonRequest(body));

  assert.equal((await change({ enabled: false })).status, 401);
  signIn(OWNER);
  assert.equal((await change({ enabled: "não" })).status, 400);
  assert.equal((await change({ enabled: false })).status, 200);
  assert.equal(getAppMetadata(OWNER)?.[UNSUBSCRIBED], true);
  assert.equal(getAppMetadata(OWNER)?.provider, "email");
  assert.equal(getAppMetadata(OTHER)?.[UNSUBSCRIBED], undefined);

  assert.equal((await change({ enabled: true })).status, 200);
  assert.equal(getAppMetadata(OWNER)?.[UNSUBSCRIBED], false);
});

test("o link do email desliga os relatórios só dessa pessoa e não se falsifica", async () => {
  const open = async (token: string) => {
    const body = new FormData();
    body.set("token", token);
    const response = await unsubscribe.POST(
      new Request("https://exemplo.pt/api", { method: "POST", body })
    );
    assert.equal(response.status, 303);
    return new URL(response.headers.get("location")!).searchParams.get(
      "status"
    );
  };
  const token = createMonthlyReportUnsubscribeToken(OWNER);
  const [, signature] = token.split(".");
  const forged = Buffer.from(
    JSON.stringify({ userId: OTHER, expiresAt: 9_999_999_999 })
  ).toString("base64url");

  assert.equal(await open(""), "invalid");
  assert.equal(await open(`${forged}.${signature}`), "invalid");
  assert.equal(getAppMetadata(OTHER)?.[UNSUBSCRIBED], undefined);

  assert.equal(await open(token), "success");
  assert.equal(await open(token), "success");
  assert.equal(getAppMetadata(OWNER)?.[UNSUBSCRIBED], true);
  assert.equal(
    await open(createMonthlyReportUnsubscribeToken(DELETED)),
    "error"
  );
});

test("confirmar a conta dá as boas-vindas uma só vez e fica no nosso site", async () => {
  db.add("profiles", { id: OWNER, welcome_email_sent_at: null });
  const open = async (query: string) => {
    const response = await callback.GET(getRequest(`/auth/callback?${query}`));
    return new URL(response.headers.get("location")!);
  };
  addEmailLink("novo", OWNER);
  const link = "token_hash=novo&type=signup&flow=signup";

  const first = await open(`${link}&next=https://mau.exemplo/`);
  assert.equal(first.origin, "https://exemplo.pt");
  assert.equal(first.pathname, "/area-cliente");
  assert.equal(emails.length, 1);

  const again = await open(link);
  assert.match(again.search, /invalid_or_expired_auth_link/);
  assert.equal(emails.length, 1);

  addEmailLink("recuperar", OWNER);
  const recovery = await open(
    "token_hash=recuperar&type=recovery&flow=recovery&next=/alterar-password"
  );
  assert.equal(recovery.pathname, "/alterar-password");
  assert.equal(emails.length, 1);

  for (const query of ["", "code=inventado"]) {
    assert.match((await open(query)).search, /error/);
  }
});

test("os ficheiros das lojas só existem quando a app estiver associada", () => {
  const { androidFingerprints, appleTeamId } = TERRA.mobileApp;
  assert.equal(android.GET().status, androidFingerprints.length ? 200 : 404);
  assert.equal(apple.GET().status, appleTeamId ? 200 : 404);
});
