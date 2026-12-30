import assert from "node:assert/strict";
import test from "node:test";

import { getWhatsAppUrl } from "../lib/business-contact";
import { getPrimaryCtaHref } from "../lib/business-primary-cta";
import { getExternalUrl } from "../lib/external-url";
import { serializeJsonLd } from "../lib/json-ld";

test("um site sem https:// passa a ter um link completo", () => {
  assert.equal(getExternalUrl("loja.exemplo.pt"), "https://loja.exemplo.pt/");
  assert.equal(
    getExternalUrl(" www.exemplo.pt/menu?dia=1 "),
    "https://www.exemplo.pt/menu?dia=1"
  );
  assert.equal(getExternalUrl("http://exemplo.pt/"), "http://exemplo.pt/");
});

test("as redes sociais aceitam o endereço ou o nome de utilizador", () => {
  const expected = "https://www.instagram.com/Loja_do.Bairro";

  for (const value of ["Loja_do.Bairro", "@Loja_do.Bairro", expected]) {
    assert.equal(getExternalUrl(value, "instagram"), expected);
  }
  assert.equal(
    getExternalUrl("instagram.com/loja", "instagram"),
    "https://instagram.com/loja"
  );
  assert.equal(
    getExternalUrl("m.facebook.com/loja", "facebook"),
    "https://m.facebook.com/loja"
  );
});

test("não cria links para textos inválidos ou perigosos", () => {
  for (const value of [
    null,
    undefined,
    "",
    "   ",
    "Nome da Página",
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    "data:text/html,olá",
    "sem-dominio",
    "https://"
  ]) {
    assert.equal(getExternalUrl(value), null, String(value));
  }
  assert.equal(getExternalUrl("Nome da Página", "facebook"), null);
  assert.equal(getExternalUrl("javascript:alert(1)", "instagram"), null);
});

test("todos os botões de WhatsApp incluem o indicativo português", () => {
  assert.equal(getWhatsAppUrl("912 345 678"), "https://wa.me/351912345678");
  assert.equal(getWhatsAppUrl("00351912345678"), "https://wa.me/351912345678");
  assert.equal(getWhatsAppUrl("sem número"), null);
  assert.equal(
    getPrimaryCtaHref({
      destination: "whatsapp",
      whatsappPhone: "912345678",
      message: "Olá & bem-vindo"
    }),
    "https://wa.me/351912345678?text=Ol%C3%A1%20%26%20bem-vindo"
  );
});

test("o botão próprio não aceita links perigosos", () => {
  assert.equal(
    getPrimaryCtaHref({ destination: "url", url: "javascript:alert(1)" }),
    null
  );
  assert.equal(
    getPrimaryCtaHref({ destination: "url", url: "https://exemplo.pt/menu" }),
    "https://exemplo.pt/menu"
  );
});

test("um negócio não consegue injetar código nos dados estruturados", () => {
  const data = { name: "</script><script>alert(1)</script>" };
  const serialized = serializeJsonLd(data);

  assert.equal(serialized.includes("<"), false);
  assert.deepEqual(JSON.parse(serialized), data);
});
