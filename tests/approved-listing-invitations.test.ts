import assert from "node:assert/strict";
import test from "node:test";

import {
  APPROVED_INVITATION_SLUGS,
  isApprovedInvitationDate
} from "../lib/approved-listing-invitations";

test("os convites só saem no dia aprovado, na hora de Lisboa", () => {
  assert.equal(isApprovedInvitationDate(new Date("2027-01-04T10:00:00Z")), true);
  assert.equal(isApprovedInvitationDate(new Date("2027-01-03T23:59:00Z")), false);
  assert.equal(isApprovedInvitationDate(new Date("2027-01-05T00:00:00Z")), false);
  assert.equal(isApprovedInvitationDate(new Date("2028-01-04T10:00:00Z")), false);
});

test("a lista aprovada tem 12 fichas diferentes", () => {
  assert.equal(APPROVED_INVITATION_SLUGS.length, 12);
  assert.equal(new Set(APPROVED_INVITATION_SLUGS).size, 12);
});
