import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";

import { emails, loadModule, reset } from "./helpers/server";

const { sendPlanActivatedEmail } = loadModule<
  typeof import("../lib/resend/sendPlanActivatedEmail")
>("lib/resend/sendPlanActivatedEmail.ts");

beforeEach(reset);

test("o email do plano ativado diz como se recebe a publicação incluída", async () => {
  for (const plan of ["featured", "premium"] as const) {
    await sendPlanActivatedEmail({
      email: "dona@example.com",
      businessName: "Café Teste",
      businessSlug: "cafe-teste",
      plan,
      currentPeriodEnd: null
    });
  }

  assert.equal(emails.length, 2);
  for (const { html } of emails) {
    assert.match(html, /uma publicação por negócio/);
    assert.match(html, /primeiro mês pago/);
    assert.match(html, /fotografia sua/);
  }
});

test("todos os sítios onde se escolhe um plano mostram a mesma promessa", () => {
  for (const path of [
    "app/plano-destaque/page.tsx",
    "components/business/BusinessPlanContent.tsx",
    "components/area-cliente/SubscriptionDialog.tsx"
  ]) {
    assert.match(readFileSync(path, "utf8"), /[{ ]SOCIAL_POST_FEATURE[,}]/, path);
  }
});
