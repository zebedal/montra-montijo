import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

import { getAuthErrorMessage } from "../lib/auth/auth-link-error";

const PROTECTED_CALL =
  /\.auth\s*\.(?:signUp|signInWithPassword|resetPasswordForEmail|resend)\(/g;

test("os pedidos que o Supabase protege levam o código da Cloudflare", () => {
  let calls = 0;

  for (const folder of ["app", "components", "lib"]) {
    for (const file of readdirSync(folder, {
      recursive: true,
      encoding: "utf8"
    })) {
      if (!/\.tsx?$/.test(file)) continue;

      const path = join(folder, file);
      const source = readFileSync(path, "utf8");

      for (const match of source.matchAll(PROTECTED_CALL)) {
        const call = source.slice(match.index, source.indexOf(");", match.index));

        calls += 1;
        assert.match(call, /captchaToken/, `${path}: ${match[0]}`);
      }
    }
  }

  assert.ok(calls >= 5);
});

test("a recusa por suspeita de bot é explicada em português", () => {
  assert.match(getAuthErrorMessage("captcha_failed", "captcha"), /robô/);
  assert.match(getAuthErrorMessage("over_request_rate_limit"), /Aguarde/);
  assert.equal(getAuthErrorMessage("outro", "Original"), "Original");
});
