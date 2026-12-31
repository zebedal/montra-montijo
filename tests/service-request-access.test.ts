import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { EMPTY_SERVICE_REQUEST } from "../lib/service-request";
import {
  businessActionSchema,
  createAccessToken,
  getPhotoData,
  getRequestErrors,
  hashAccessToken,
  hashAddress,
  isSameOrigin,
  newRequestSchema,
  readJsonBody,
  tokenSchema,
  trackingActionSchema
} from "../lib/service-request-access";
import { canRespond } from "../lib/service-request-tracking";

const draft = {
  ...EMPTY_SERVICE_REQUEST,
  service: "limpezas",
  details: "Casa, Todas as semanas",
  locality: "Montijo",
  timing: "this_week",
  name: "Ana",
  phone: "912345678"
};
const payload = { draft, excluded: [], includesUnowned: false, website: "" };
const id = "11111111-1111-4111-8111-111111111111";

test("cada código é único e não se guarda", () => {
  const tokens = Array.from({ length: 200 }, createAccessToken);
  assert.equal(new Set(tokens).size, 200);
  assert.ok(tokens.every((token) => tokenSchema.safeParse(token).success));
  assert.match(hashAccessToken(tokens[0]), /^[0-9a-f]{64}$/);
  ["", "a", `${tokens[0]}a`, `${tokens[0].slice(1)}'`].forEach((token) =>
    assert.ok(!tokenSchema.safeParse(token).success, token)
  );
});

test("só o próprio site pode chamar as rotas", () => {
  const check = (headers: Record<string, string>) =>
    isSameOrigin(new Headers({ host: "montra.test", ...headers }));
  assert.ok(check({ origin: "https://montra.test" }));
  assert.ok(!check({}));
  assert.ok(!check({ origin: "null" }));
  assert.ok(!check({ origin: "https://montra.test.example.com" }));
  assert.ok(
    !check({ origin: "https://montra.test", "sec-fetch-site": "cross-site" })
  );
});

test("o endereço IP não fica guardado", () => {
  const hash = (ip: string, secret = "x") =>
    hashAddress(new Headers({ "x-real-ip": ip }), secret);
  assert.match(hash("192.0.2.1"), /^[0-9a-f]{64}$/);
  assert.notEqual(hash("192.0.2.1"), hash("192.0.2.2"));
  assert.notEqual(hash("192.0.2.1"), hash("192.0.2.1", "y"));
});

test("um corpo grande demais ou estragado é recusado", async () => {
  const send = (body: string, type = "application/json") =>
    readJsonBody(
      new Request("https://montra.test", {
        method: "POST",
        headers: { "content-type": type },
        body
      }),
      20
    );
  assert.deepEqual(await send('{"a":1}'), { a: 1 });
  assert.equal(await send(`{"a":"${"x".repeat(50)}"}`), null);
  assert.equal(await send("{"), null);
  assert.equal(await send('{"a":1}', "text/plain"), null);
});

test("o pedido só aceita os campos conhecidos", () => {
  assert.ok(newRequestSchema.safeParse(payload).success);
  [
    { ...payload, is_test: false },
    { ...payload, recipients: [id] },
    { ...payload, draft: { ...draft, plan: "premium" } },
    { ...payload, excluded: ["1 or 1=1"] },
    { ...payload, draft: { ...draft, description: "x".repeat(601) } }
  ].forEach((body) => assert.ok(!newRequestSchema.safeParse(body).success));
});

test("os caracteres invisíveis são retirados", () => {
  const parsed = newRequestSchema.parse({
    ...payload,
    draft: { ...draft, description: "Limpar\u0000 a \u202esala\nhoje" }
  });
  assert.equal(parsed.draft.description, "Limpar a sala\nhoje");
});

test("o servidor repete as regras do formulário", () => {
  assert.deepEqual(getRequestErrors(draft), {});
  const fields = (changes: object) =>
    Object.keys(getRequestErrors({ ...draft, ...changes }));
  assert.deepEqual(fields({ description: "Ver www.exemplo.pt" }), ["description"]);
  assert.deepEqual(fields({ phone: "123" }), ["phone"]);
  assert.deepEqual(fields({ service: "x" }).includes("service"), true);
  assert.deepEqual(fields({ details: "Casa, www.exemplo.pt" }), ["details"]);
  assert.deepEqual(fields({ contactMode: "choose" }), ["email"]);
});

test("a fotografia tem de ser mesmo um JPEG", () => {
  const photo = (bytes: number[]) =>
    `data:image/jpeg;base64,${Buffer.from([...bytes, ...Array(120).fill(0)]).toString("base64")}`;
  assert.equal(getPhotoData(""), null);
  assert.ok(getPhotoData(photo([0xff, 0xd8, 0xff])));
  assert.equal(getPhotoData(photo([0x3c, 0x73, 0x76, 0x67])), undefined);
});

test("cada lado só faz o que lhe pertence", () => {
  const token = createAccessToken();
  const tracking = (body: object) => trackingActionSchema.safeParse(body).success;
  const business = (body: object) => businessActionSchema.safeParse(body).success;
  assert.ok(tracking({ token, action: "close" }));
  assert.ok(!tracking({ token, action: "respond", response: "declined", message: "" }));
  assert.ok(!tracking({ token, action: "choose" }));
  assert.ok(business({ token, action: "read" }));
  assert.ok(business({ recipientId: id, action: "read" }));
  assert.ok(!business({ action: "read" }), "sem código nem sessão");
  assert.ok(!business({ token, recipientId: id, action: "read" }));
  assert.ok(!business({ token, action: "close" }));
});

test("o negócio não salta passos para chegar ao telefone", () => {
  const seen = { hasSeenContact: true };
  const unseen = { hasSeenContact: false };
  assert.ok(!canRespond("call", unseen, "will_contact"));
  assert.ok(canRespond("call", seen, "will_contact"));
  assert.ok(!canRespond("call", seen, "interested"));
  assert.ok(canRespond("choose", unseen, "interested"));
  assert.ok(!canRespond("choose", unseen, "will_contact"));
  assert.ok(!canRespond("choose", { ...unseen, isChosen: true }, "declined"));
});

test("as tabelas dos pedidos estão fechadas a quem não é o servidor", () => {
  const sql = readFileSync(
    new URL(
      "../supabase/migrations/20261231195352_add_service_requests.sql",
      import.meta.url
    ),
    "utf8"
  );
  [
    "service_requests",
    "service_request_photos",
    "service_request_recipients"
  ].forEach((table) => {
    assert.ok(sql.includes(`alter table public.${table} enable row level security`));
    assert.ok(
      sql.includes(`revoke all on public.${table} from public, anon, authenticated`)
    );
  });
  assert.ok(!/create policy/i.test(sql));
});
