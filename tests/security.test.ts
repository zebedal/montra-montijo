import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import nextConfig from "../next.config";
import { hoursAgo, isDraftTooLarge } from "../lib/abuse-limits";
import { getSafeNextPath } from "../lib/auth/safe-next-path";

const FALLBACK = "/area-cliente";

test("depois do login só se volta a páginas do próprio site", () => {
  for (const next of [
    "https://exemplo.com",
    "//exemplo.com",
    "/\\exemplo.com",
    "/\t/exemplo.com",
    "/\\/exemplo.com",
    "/.//exemplo.com",
    "javascript:alert(1)",
    "",
    null,
    undefined
  ]) {
    assert.equal(getSafeNextPath(next, FALLBACK), FALLBACK, String(next));
  }
});

test("um regresso válido mantém a página, os filtros e a âncora", () => {
  for (const next of [
    "/nova-password",
    "/area-cliente/pedidos-orcamento?estado=novo&pagina=2",
    "/negocio/padaria-montijo?reivindicar=1#contactos"
  ]) {
    assert.equal(getSafeNextPath(next, FALLBACK), next);
  }
});

test("um rascunho normal passa e um exagerado é recusado", () => {
  assert.equal(isDraftTooLarge({ form: {}, imageUrls: ["a", "b"] }), false);
  assert.equal(isDraftTooLarge({ form: {}, imageUrls: Array(9).fill("a") }), true);
  assert.equal(isDraftTooLarge({ form: { name: "a".repeat(100_001) } }), true);
  assert.equal(isDraftTooLarge(null), false);
});

test("a janela dos limites conta para trás", () => {
  assert.equal(
    hoursAgo(24, Date.parse("2026-12-31T12:00:00Z")),
    "2026-12-30T12:00:00.000Z"
  );
});

test("todas as páginas saem com os cabeçalhos de segurança", async () => {
  const rules = await nextConfig.headers!();
  const all = rules.find((rule) => rule.source === "/:path*");
  const headers = new Map(all?.headers.map(({ key, value }) => [key, value]));

  assert.match(headers.get("Content-Security-Policy")!, /frame-ancestors 'self'/);
  assert.equal(headers.get("X-Content-Type-Options"), "nosniff");
  assert.match(headers.get("Permissions-Policy")!, /geolocation=\(self\)/);
});

test("aprovar uma reivindicação nunca tira um negócio a outro cliente", () => {
  const source = readFileSync(
    "app/api/admin/business-claims/[claimId]/route.ts",
    "utf8"
  );
  const guard = source.indexOf("business.user_id !== process.env.ADMIN_USER_ID");

  assert.ok(guard > 0);
  assert.ok(guard < source.indexOf("user_id: claim.claimant_user_id"));
});
