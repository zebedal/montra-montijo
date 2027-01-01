import assert from "node:assert/strict";
import test from "node:test";

import {
  getApprovedInvitationSlugs,
  getInvitationDemandNote
} from "../lib/approved-listing-invitations";
import { APPROVED_INVITATION_BATCHES } from "../terra/invitations";

test("os convites só saem nos dias aprovados, na hora de Lisboa", () => {
  const newYear = getApprovedInvitationSlugs(new Date("2027-01-01T15:30:00Z"));
  const first = getApprovedInvitationSlugs(new Date("2027-01-04T10:00:00Z"));
  const second = getApprovedInvitationSlugs(new Date("2027-01-11T10:00:00Z"));

  assert.ok(first.includes("kilomat-montijo"));
  assert.ok(newYear.includes("quali-pro-montijo"));
  assert.ok(!newYear.includes("kilomat-montijo"));
  assert.ok(!first.includes("quali-pro-montijo"));
  assert.ok(!first.includes("turimonti-montijo"));
  assert.ok(second.includes("turimonti-montijo"));

  for (const day of [
    "2026-12-31T23:59:00Z",
    "2027-01-02T00:00:00Z",
    "2027-01-03T23:59:00Z",
    "2027-01-05T00:00:00Z",
    "2027-01-10T23:59:00Z",
    "2027-01-12T00:00:00Z",
    "2028-01-04T10:00:00Z"
  ]) {
    assert.deepEqual(getApprovedInvitationSlugs(new Date(day)), []);
  }
});

test("os envios têm 16, 12 e 6 fichas e nenhuma se repete", () => {
  const slugs = APPROVED_INVITATION_BATCHES.flatMap((batch) => batch.slugs);

  assert.deepEqual(
    APPROVED_INVITATION_BATCHES.map((batch) => batch.slugs.length),
    [16, 12, 6]
  );
  assert.equal(new Set(slugs).size, 34);
});

test("só obras e mudanças falam dos pedidos no Facebook", () => {
  assert.match(getInvitationDemandNote("quali-pro-montijo") ?? "", /17 pedidos de obras/);
  assert.match(getInvitationDemandNote("pison-express-montijo") ?? "", /6 pedidos de mudanças/);
  assert.match(getInvitationDemandNote("sadomove") ?? "", /6 pedidos de mudanças/);
  assert.equal(getInvitationDemandNote("janelas-garcia-montijo"), null);
  assert.equal(getInvitationDemandNote("hipolimpa-montijo"), null);
  assert.equal(getInvitationDemandNote("kilomat-montijo"), null);
});
