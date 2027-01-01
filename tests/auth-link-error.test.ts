import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  getAuthNotice,
  getCallbackErrorCode,
  getAuthErrorMessage
} from "../lib/auth/auth-link-error";

test("um link expirado de registo permite pedir nova confirmação", () => {
  const notice = getAuthNotice("invalid_or_expired_auth_link", "signup");
  assert.equal(notice?.action, "resend-confirmation");
});

test("um link expirado de recuperação encaminha para a recuperação", () => {
  const notice = getAuthNotice("invalid_or_expired_auth_link", "recovery");
  assert.equal(notice?.action, "recover-password");
});

test("um link sem flow continua a mostrar uma explicação", () => {
  assert.equal(
    getAuthNotice("invalid_auth_link", null)?.action,
    "resend-confirmation"
  );
});

test("sem erro, ou com um erro desconhecido, não há aviso", () => {
  assert.equal(getAuthNotice(null, null), null);
  assert.equal(getAuthNotice("<script>", "signup"), null);
});

test("o callback distingue links expirados de um acesso cancelado", () => {
  assert.equal(
    getCallbackErrorCode(
      new URLSearchParams("error=access_denied&error_code=otp_expired")
    ),
    "invalid_or_expired_auth_link"
  );
  assert.equal(
    getCallbackErrorCode(new URLSearchParams("error=access_denied")),
    "auth_failed"
  );
  assert.equal(
    getCallbackErrorCode(new URLSearchParams("")),
    "invalid_auth_link"
  );
  assert.equal(getAuthNotice("auth_failed", "signup")?.action, "none");
});

test("o limite de envios tem uma mensagem própria", () => {
  assert.match(
    getAuthErrorMessage("over_email_send_rate_limit"),
    /Aguarde/
  );
  assert.doesNotMatch(getAuthErrorMessage(undefined), /Aguarde/);
});

test("a falta da chave de administração ou do email não impede a entrada", () => {
  const route = readFileSync("app/auth/callback/route.ts", "utf8");

  // Importados no topo, estes módulos falham antes de a rota responder.
  assert.doesNotMatch(route, /^import .*@\/lib\/(?:resend|supabase\/admin)/m);
  assert.match(route, /try \{\s+const \{ sendWelcomeEmailOnce \} = await import\(/);
});
