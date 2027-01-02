import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import { addDaysToDate, getLisbonDate } from "../lib/lisbon-date";
import {
  addUser,
  db,
  jsonRequest,
  loadModule,
  reset,
  signIn,
  signInToApp,
  silenceLogs
} from "./helpers/server";

type Route = Record<"PUT" | "DELETE", (request: Request) => Promise<Response>>;
const campaigns = loadModule<Route>("app/api/business-campaigns/route.ts");

const OWNER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const SHOP = "10000000-0000-4000-8000-000000000001";
const today = getLisbonDate();

silenceLogs();
beforeEach(() => {
  reset();
  addUser(OWNER, "dono@exemplo.pt");
  addUser(OTHER, "outra@exemplo.pt");
  db.add("businesses", {
    id: SHOP,
    user_id: OWNER,
    name: "Loja de Teste",
    plan: "premium",
    whatsapp_phone: null
  });
});

const values = {
  campaignId: null,
  businessId: SHOP,
  type: "offer",
  title: "Menu de almoço",
  description: null,
  imagePath: `businesses/${SHOP}/campaigns/a.jpg`,
  startsOn: today,
  endsOn: addDaysToDate(today, 7),
  ctaType: null,
  ctaDestination: null,
  ctaUrl: null,
  ctaMessage: null,
  isActive: true
};
const rows = () => db.rows<{ id: string; title: string }>("business_campaigns");

test("a app cria, muda e apaga uma campanha com o código da sessão", async () => {
  const session = signInToApp(OWNER);
  const created = await campaigns.PUT(jsonRequest(values, "PUT", session));
  assert.equal(created.status, 200);
  const { campaignId } = await created.json();

  const again = await campaigns.PUT(jsonRequest(values, "PUT", session));
  assert.equal(again.status, 409);

  const changed = await campaigns.PUT(
    jsonRequest({ ...values, campaignId, title: "Outro título" }, "PUT", session)
  );
  assert.equal(changed.status, 200);
  assert.equal(rows()[0].title, "Outro título");

  const removed = await campaigns.DELETE(
    jsonRequest({ campaignId, businessId: SHOP }, "DELETE", session)
  );
  assert.equal(removed.status, 200);
  assert.equal(rows().length, 0);
});

test("o site continua a guardar campanhas com os cookies", async () => {
  signIn(OWNER);
  assert.equal((await campaigns.PUT(jsonRequest(values, "PUT"))).status, 200);
});

test("só o dono, e só no Premium, guarda campanhas", async () => {
  const save = (session?: ReturnType<typeof signInToApp>) =>
    campaigns.PUT(jsonRequest(values, "PUT", session));
  assert.equal((await save()).status, 401);
  assert.equal((await save(signInToApp(OTHER))).status, 404);
  db.rows<{ plan: string }>("businesses")[0].plan = "featured";
  assert.equal((await save(signInToApp(OWNER))).status, 403);
  assert.equal(rows().length, 0);
});
