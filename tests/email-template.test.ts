import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  emailButton,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "../lib/emails/template";

test("o modelo de email inclui título, conteúdo, logótipo e contacto", () => {
  const html = renderEmail({
    title: "Título",
    preheader: "Resumo",
    content:
      emailParagraph("Olá") + emailButton("Abrir", "https://exemplo.pt/a")
  });

  assert.match(html, /<h1[^>]*>Título<\/h1>/);
  assert.match(html, /href="https:\/\/exemplo\.pt\/a"/);
  assert.match(html, /new-logo\.png/);
  assert.match(html, /mailto:geral@montramontijo\.pt/);
});

test("escapeHtml neutraliza HTML vindo de fora", () => {
  assert.equal(
    escapeHtml(`<b>"Tê" & 'Cª'</b>`),
    "&lt;b&gt;&quot;Tê&quot; &amp; &#039;Cª&#039;&lt;/b&gt;"
  );
});

test("os modelos do Supabase levam o código de confirmação para o site", () => {
  for (const [file, type] of [
    ["confirmacao-registo", "email"],
    ["recuperacao-palavra-passe", "recovery"]
  ]) {
    const html = readFileSync(`supabase/templates/${file}.html`, "utf8");

    assert.ok(
      html.includes(
        `href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=${type}"`
      )
    );
  }
});
