import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import { getAppErrorKey, MAX_APP_ERROR_EMAILS } from "../lib/app-error";
import {
  getAndroidAssociation,
  getAndroidReturnUrl,
  getAppleAssociation
} from "../lib/mobile-app";
import {
  emails,
  jsonRequest,
  loadModule,
  reset,
  silenceLogs
} from "./helpers/server";

const { POST } = loadModule<typeof import("../app/api/app-errors/route")>(
  "app/api/app-errors/route.ts"
);

silenceLogs();
beforeEach(reset);

test("um erro da app chega por email, sem dados de quem a usava", async () => {
  const response = await POST(
    jsonRequest({
      message: "Falhou <b>aqui</b> ana@exemplo.pt 912 345 678",
      stack: "at Ecrã (eyJhbGciOi.eyJzdWIi.abc)",
      screen: "/negocio/cafe",
      version: "1.0.0",
      system: "android 16"
    })
  );
  assert.equal(response.status, 200);
  assert.equal(emails.length, 1);
  assert.equal(emails[0].to, "geral@montramontijo.pt");
  const { html } = emails[0];
  for (const hidden of [
    "ana@exemplo.pt",
    "912 345 678",
    "eyJhbGciOi",
    "<b>aqui"
  ]) {
    assert.equal(html.includes(hidden), false, hidden);
  }
  assert.ok(html.includes("/negocio/cafe"));
});

test("um aviso sem mensagem, mal escrito ou enorme é recusado", async () => {
  for (const body of [
    {},
    { message: " " },
    { message: "x".repeat(20_000) },
    5
  ]) {
    assert.equal((await POST(jsonRequest(body))).status, 400);
  }
  const broken = new Request("https://exemplo.pt", {
    method: "POST",
    body: "{"
  });
  assert.equal((await POST(broken)).status, 400);
  assert.equal(emails.length, 0);
});

test("os avisos de um dia têm um limite", () => {
  const key = (message: string, day = "2027-01-02") =>
    getAppErrorKey(
      { message, stack: "", screen: "", version: "1.0.0", system: "" },
      day
    );
  assert.equal(key("a"), key("a"));
  assert.notEqual(key("a"), key("a", "2027-01-03"));
  const keys = new Set(Array.from({ length: 500 }, (_, i) => key(`erro ${i}`)));
  assert.equal(keys.size, MAX_APP_ERROR_EMAILS);
});

test("sem as contas das lojas, o site não associa nenhuma app", () => {
  const app = {
    id: "pt.exemplo.app",
    androidFingerprints: [],
    appleTeamId: ""
  };
  assert.equal(getAndroidAssociation(app), null);
  assert.equal(getAppleAssociation(app), null);

  const ready = {
    ...app,
    androidFingerprints: ["AA:BB"],
    appleTeamId: "EQUIPA"
  };
  const [android] = getAndroidAssociation(ready)!;
  assert.equal(android.target.package_name, "pt.exemplo.app");
  assert.deepEqual(android.target.sha256_cert_fingerprints, ["AA:BB"]);
  assert.deepEqual(getAppleAssociation(ready)!.webcredentials.apps, [
    "EQUIPA.pt.exemplo.app"
  ]);
});

test("o botão de regresso só abre a app da Montra", () => {
  const url = new URL("https://www.exemplo.pt/app/google?code=a%23b%3Bc");
  assert.equal(
    getAndroidReturnUrl(url),
    "intent://www.exemplo.pt/app/google?code=a%23b%3Bc#Intent;scheme=https;package=pt.montramontijo.app;end"
  );
});
