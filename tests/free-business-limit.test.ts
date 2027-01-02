import assert from "node:assert/strict";
import { test } from "node:test";

import {
  formatFreeBusinesses,
  formatFreeLimitFeature,
  formatPaidLimitFeature,
  hasReachedFreeLimit,
  MAX_FREE_BUSINESSES
} from "../lib/free-business-limit";
import { loadModule } from "./helpers/server";

const { isFreeLimitReached } = loadModule<
  typeof import("../lib/queries/isFreeLimitReached")
>("lib/queries/isFreeLimitReached.ts");

test("o limite bloqueia só ao chegar ao máximo e nunca a conta da Montra", () => {
  const check = (freeBusinesses: number, isAdmin = false) =>
    hasReachedFreeLimit({ freeBusinesses, isAdmin });

  assert.equal(check(MAX_FREE_BUSINESSES - 1), false);
  assert.equal(check(MAX_FREE_BUSINESSES), true);
  assert.equal(check(MAX_FREE_BUSINESSES + 1), true);
  assert.equal(check(200, true), false);
});

test("os textos acompanham o número, no singular e no plural", () => {
  assert.equal(formatFreeBusinesses(1), "1 negócio gratuito");
  assert.equal(formatFreeBusinesses(2), "2 negócios gratuitos");
  assert.equal(formatFreeLimitFeature(1), "1 negócio gratuito por conta");
  assert.equal(
    formatFreeLimitFeature(2),
    "Até 2 negócios gratuitos por conta"
  );
  assert.equal(
    formatPaidLimitFeature(1),
    "Não conta para o limite de 1 gratuito"
  );
  assert.equal(
    formatPaidLimitFeature(2),
    "Não conta para o limite de 2 gratuitos"
  );
});

test("conta os gratuitos e os meses oferecidos da própria conta", async () => {
  const calls: unknown[] = [];
  const supabase = (result: object) => {
    const query = {
      select: () => query,
      eq: (...args: unknown[]) => (calls.push(args), query),
      or: async (filter: string) => (calls.push(filter), result)
    };
    return { from: () => query } as never;
  };

  assert.equal(
    await isFreeLimitReached(supabase({ count: 2, error: null }), "dono"),
    true
  );
  assert.deepEqual(calls, [
    ["user_id", "dono"],
    "plan.eq.free,subscription_status.eq.free_month"
  ]);

  // Sem conseguir contar, não publica.
  await assert.rejects(
    isFreeLimitReached(supabase({ count: null, error: new Error("x") }), "dono")
  );
});
