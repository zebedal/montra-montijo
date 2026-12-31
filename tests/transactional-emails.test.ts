import assert from "node:assert/strict";
import test from "node:test";

import {
  buildClaimReceivedEmail,
  buildClaimRejectedEmail
} from "../lib/emails/business-claim";
import { buildQuoteRequestConfirmationEmail } from "../lib/emails/quote-request-confirmation";
import {
  buildWeeklySummaryEmail,
  type WeeklySummary
} from "../lib/emails/weekly-summary";
import { getLisbonDayStart } from "../lib/lisbon-date";
import { getPreviousWeek, summarizeVisits } from "../lib/weekly-summary";

const claimsUrl = "https://www.montramontijo.pt/area-cliente/reivindicacoes";

test("a recusa de uma reivindicação leva o motivo, sem HTML por escapar", () => {
  const email = buildClaimRejectedEmail({
    businessName: "Café <b>Tê</b>",
    claimsUrl,
    reason: "Falta um comprovativo.\n<script>"
  });

  assert.match(email.html, /Falta um comprovativo\.<br>&lt;script&gt;/);
  assert.match(email.html, /Café &lt;b&gt;Tê/);
  assert.match(email.text, /Falta um comprovativo\./);
  assert.match(email.subject, /não foi aprovado/);
});

test("a confirmação de uma reivindicação indica onde a acompanhar", () => {
  const email = buildClaimReceivedEmail({ businessName: "Café", claimsUrl });

  assert.ok(email.html.includes(`href="${claimsUrl}"`));
  assert.ok(email.text.includes(claimsUrl));
});

test("a confirmação de orçamento liga à página do negócio", () => {
  const businessUrl = "https://www.montramontijo.pt/negocio/cafe";
  const email = buildQuoteRequestConfirmationEmail({
    businessName: "Café & Cª",
    businessUrl
  });

  assert.ok(email.html.includes(`href="${businessUrl}"`));
  assert.match(email.html, /Café &amp; Cª/);
});

test("o dia começa à meia-noite de Lisboa, no inverno e no verão", () => {
  assert.equal(
    getLisbonDayStart("2027-01-04").toISOString(),
    "2027-01-04T00:00:00.000Z"
  );
  assert.equal(
    getLisbonDayStart("2027-07-05").toISOString(),
    "2027-07-04T23:00:00.000Z"
  );
});

test("o resumo cobre a semana anterior, de segunda a domingo", () => {
  for (const day of ["2027-01-04T08:00:00Z", "2027-01-10T23:00:00Z"]) {
    const week = getPreviousWeek(new Date(day));
    assert.equal(week.key, "2026-12-28");
    assert.equal(week.label, "28 de dezembro a 3 de janeiro");
    assert.equal(week.start.toISOString(), "2026-12-28T00:00:00.000Z");
    assert.equal(week.end.toISOString(), "2027-01-04T00:00:00.000Z");
  }
});

test("as visitas são separadas por semana e por ficha", () => {
  const week = getPreviousWeek(new Date("2027-01-04T08:00:00Z"));
  const event = (business_id: string, event_type: string, day: string) => ({
    business_id,
    event_type,
    created_at: `${day}T12:00:00Z`
  });

  assert.deepEqual(
    summarizeVisits(
      [
        event("a", "page_view", "2026-12-22"),
        event("a", "phone_click", "2026-12-22"),
        event("a", "page_view", "2026-12-29"),
        event("b", "page_view", "2026-12-29"),
        event("b", "page_view", "2026-12-30"),
        event("b", "phone_click", "2026-12-30"),
        event("b", "campaign_view", "2026-12-30")
      ],
      week
    ),
    {
      pageViews: 3,
      previousPageViews: 1,
      interactions: 1,
      topBusinesses: [
        { businessId: "b", views: 2 },
        { businessId: "a", views: 1 }
      ]
    }
  );
});

const emptySummary: WeeklySummary = {
  periodLabel: "28 de dezembro a 3 de janeiro",
  newAccounts: 0,
  totalAccounts: 14,
  newOwnerBusinesses: [],
  newMontraBusinesses: 0,
  newClaims: [],
  pendingClaims: 0,
  quoteRequests: [],
  activatedPlans: [],
  cancelledPlans: [],
  failedRenewals: [],
  payingBusinesses: 0,
  pageViews: 0,
  previousPageViews: 0,
  interactions: 0,
  topBusinesses: []
};

test("o resumo só pede uma decisão quando há reivindicações pendentes", () => {
  const adminUrl = "https://www.montramontijo.pt/admin/reivindicacoes";

  assert.ok(!buildWeeklySummaryEmail(emptySummary, adminUrl).html.includes(adminUrl));

  const email = buildWeeklySummaryEmail(
    { ...emptySummary, pendingClaims: 1, quoteRequests: ["Café", "Café", "Bar"] },
    adminUrl
  );
  assert.ok(email.html.includes(adminUrl));
  assert.match(email.text, /Pedidos de orçamento: 3: Café \(2\), Bar/);
});
