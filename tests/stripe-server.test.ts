import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("sem chave do Stripe, apagar um negócio gratuito não falha ao carregar", async () => {
  const previous = process.env.STRIPE_SECRET_KEY;
  delete process.env.STRIPE_SECRET_KEY;

  try {
    const { stripe } = await import("../lib/stripe/server");
    assert.ok(stripe.subscriptions);
  } finally {
    if (previous !== undefined) process.env.STRIPE_SECRET_KEY = previous;
  }

  // Só se fala com o Stripe quando há uma subscrição para terminar.
  assert.match(
    readFileSync("app/api/delete-business/route.ts", "utf8"),
    /hasSubscriptionToCancel\(business\)\s+\) \{\s+await stripe\./
  );
});
