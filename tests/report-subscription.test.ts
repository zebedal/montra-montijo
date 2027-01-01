import assert from "node:assert/strict";
import test from "node:test";

import {
  getReportSubscriptionMetadata,
  hasUnsubscribedFromMonthlyReports
} from "../lib/report-subscription";

const now = new Date("2027-01-01T12:00:00Z");

test("quem nunca escolheu recebe os relatórios", () => {
  assert.equal(hasUnsubscribedFromMonthlyReports(undefined), false);
  assert.equal(hasUnsubscribedFromMonthlyReports({ provider: "email" }), false);
});

test("desligar trava os relatórios e guarda a data", () => {
  const metadata = getReportSubscriptionMetadata(false, now);

  assert.equal(hasUnsubscribedFromMonthlyReports(metadata), true);
  assert.equal(
    metadata.monthly_business_reports_unsubscribed_at,
    "2027-01-01T12:00:00.000Z"
  );
});

test("voltar a ligar repõe os relatórios e apaga a data", () => {
  const metadata = getReportSubscriptionMetadata(true, now);

  assert.equal(hasUnsubscribedFromMonthlyReports(metadata), false);
  assert.equal(metadata.monthly_business_reports_unsubscribed_at, null);
});
