import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  buildServiceRequestChosenEmail,
  buildServiceRequestConfirmationEmail,
  buildServiceRequestEmail,
  buildServiceRequestFollowUpEmail,
  buildServiceRequestReplyEmail,
  buildServiceRequestResolvedEmail
} from "../lib/emails/service-request";
import { EMPTY_SERVICE_REQUEST } from "../lib/service-request";
import {
  createEmailToken,
  readEmailToken,
  tokenSchema
} from "../lib/service-request-access";
import {
  areRequestEmailsEnabled,
  getDueRequestEmail
} from "../lib/service-request-notifications";
import { getOtherContacts } from "../lib/service-request-routing";

const id = "11111111-1111-4111-8111-111111111111";
const otherId = "22222222-2222-4222-8222-222222222222";

test("os emails só saem do site público e com a variável ligada", () => {
  const on = "true";
  const check = (VERCEL_ENV?: string, SERVICE_REQUEST_EMAILS_ENABLED?: string) =>
    areRequestEmailsEnabled({ VERCEL_ENV, SERVICE_REQUEST_EMAILS_ENABLED });
  assert.ok(check("production", on));
  assert.ok(!check("production"));
  assert.ok(!check("production", "1"));
  assert.ok(!check("preview", on));
  assert.ok(!check("development", on));
  assert.ok(!check(undefined, on));
});

test("o link do email só abre o seu lado do seu pedido", () => {
  const token = createEmailToken("request", id, "chave");
  assert.ok(tokenSchema.safeParse(token).success);
  assert.equal(readEmailToken("request", token, "chave"), id);
  assert.equal(readEmailToken("recipient", token, "chave"), null);
  assert.equal(readEmailToken("request", token, "outra"), null);
  assert.equal(
    readEmailToken("request", token.replace(id, otherId), "chave"),
    null
  );
  assert.equal(readEmailToken("request", `${token}a`, "chave"), null);
  assert.equal(readEmailToken("request", id, "chave"), null);
  assert.equal(readEmailToken("request", "", "chave"), null);
});

test("os avisos saem na hora certa e nunca a pedidos antigos", () => {
  const now = Date.parse("2027-01-10T09:00:00Z");
  const due = (hours: number, hasAnswer = false) =>
    getDueRequestEmail(new Date(now - hours * 3_600_000).toISOString(), hasAnswer, now);
  assert.equal(due(0.1), null);
  assert.equal(due(1), "created");
  assert.equal(due(23.9, true), "created");
  assert.equal(due(24), "follow_up");
  assert.equal(due(30, true), null);
  assert.equal(due(48), "resolved");
  assert.equal(due(60, true), "resolved");
  assert.equal(due(84), null);
});

test("as tarefas automáticas passam por todas as janelas", () => {
  const { crons } = JSON.parse(readFileSync("vercel.json", "utf8")) as {
    crons: { path: string; schedule: string }[];
  };
  const hours = crons
    .filter(({ path }) => path === "/api/cron/send-service-request-emails")
    .map(({ schedule }) => Number(schedule.split(" ")[1]));
  for (let created = 0; created < 24; created += 1) {
    const seen = new Set(
      [0, 1, 2, 3, 4].flatMap((day) =>
        hours.map((hour) =>
          getDueRequestEmail(
            new Date(Date.UTC(2027, 0, 1, created)).toISOString(),
            false,
            Date.UTC(2027, 0, 1 + day, hour)
          )
        )
      )
    );
    assert.ok(seen.has("follow_up") && seen.has("resolved"), `${created}h`);
  }
});

test("quem ainda não recebeu o pedido aparece primeiro nos contactos", () => {
  const business = (name: string, phone: string | null) => ({
    id: name, name, slug: name, locality: "Montijo", phone, canReceive: true
  });
  const all = [business("a", "1"), business("b", "2"), business("c", null)];
  const names = (ids: string[]) => getOtherContacts(all, ids).map(({ name }) => name);
  assert.deepEqual(names(["a"]), ["b"]);
  assert.deepEqual(names(["a", "b"]), ["a", "b"]);
});

test("os emails não levam dados a mais", () => {
  const request = {
    ...EMPTY_SERVICE_REQUEST,
    service: "limpezas",
    description: "Texto livre escrito por alguém",
    locality: "Montijo",
    timing: "this_week",
    name: "Ana Exemplo",
    phone: "912 345 678",
    email: "ana@example.com"
  };
  const url = "https://example.com/p#codigo";
  const toRequester = [
    buildServiceRequestConfirmationEmail(request, url),
    buildServiceRequestReplyEmail(request, "Negócio", "", url),
    buildServiceRequestFollowUpEmail(request, [], url),
    buildServiceRequestResolvedEmail(request, url)
  ];
  const toBusiness = [
    buildServiceRequestEmail(request, "Negócio", url),
    buildServiceRequestChosenEmail(request, "Negócio", url)
  ];
  [...toRequester, ...toBusiness].forEach(({ subject, html }) => {
    assert.ok(html.includes(url), subject);
    assert.ok(!html.replace(/\s/g, "").includes("912345678"), subject);
    assert.ok(!html.includes("ana@example.com"), subject);
  });
  // O email de quem pediu pode ser de outra pessoa: não leva texto livre.
  toRequester.forEach(({ subject, html }) => {
    assert.ok(!html.includes("Texto livre"), subject);
    assert.ok(!html.includes("Ana"), subject);
  });
  toBusiness.forEach(({ html }) => assert.ok(html.includes("Texto livre")));
});
