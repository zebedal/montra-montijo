import assert from "node:assert/strict";
import test from "node:test";

import { shouldShowWelcome, WELCOME_CLOSED_KEY } from "../lib/welcome";

const now = new Date("2027-01-10T12:00:00Z");

test("uma conta acabada de confirmar vê as boas-vindas", () => {
  assert.equal(
    shouldShowWelcome(
      {
        created_at: "2026-12-20T12:00:00Z",
        confirmed_at: "2027-01-10T11:59:00Z"
      },
      now
    ),
    true
  );
  assert.equal(
    shouldShowWelcome({ created_at: "2027-01-10T11:59:00Z" }, now),
    true
  );
});

test("as boas-vindas não voltam depois de fechadas", () => {
  assert.equal(
    shouldShowWelcome(
      {
        created_at: "2027-01-10T11:00:00Z",
        user_metadata: { [WELCOME_CLOSED_KEY]: "2027-01-10T11:30:00Z" }
      },
      now
    ),
    false
  );
});

test("as contas antigas não veem as boas-vindas", () => {
  assert.equal(
    shouldShowWelcome(
      {
        created_at: "2026-08-01T12:00:00Z",
        confirmed_at: "2026-08-01T12:05:00Z"
      },
      now
    ),
    false
  );
});
