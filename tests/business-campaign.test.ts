import assert from "node:assert/strict";
import test from "node:test";

import {
  getCampaignDatesError,
  isCampaignCurrentlyActive
} from "../lib/business-campaign";
import { addDaysToDate, getLisbonDate } from "../lib/lisbon-date";

const today = "2026-08-10";

test("uma campanha nova não pode começar no passado", () => {
  assert.match(
    getCampaignDatesError({
      startsOn: "2026-08-09",
      endsOn: "2026-08-20",
      today
    }) ?? "",
    /início/
  );
  assert.equal(
    getCampaignDatesError({ startsOn: today, endsOn: today, today }),
    null
  );
});

test("uma campanha em curso pode ser editada sem mudar o início", () => {
  const running = { previousStartsOn: "2026-08-01", today };

  assert.equal(
    getCampaignDatesError({
      ...running,
      startsOn: "2026-08-01",
      endsOn: "2026-08-20"
    }),
    null
  );
  assert.match(
    getCampaignDatesError({
      ...running,
      startsOn: "2026-08-05",
      endsOn: "2026-08-20"
    }) ?? "",
    /início/
  );
});

test("a data de fim não pode ser anterior ao início nem a hoje", () => {
  assert.match(
    getCampaignDatesError({
      startsOn: "2026-08-15",
      endsOn: "2026-08-14",
      today
    }) ?? "",
    /fim/
  );
  assert.match(
    getCampaignDatesError({
      startsOn: "2026-08-01",
      endsOn: "2026-08-09",
      previousStartsOn: "2026-08-01",
      today
    }) ?? "",
    /fim/
  );
});

test("a campanha está ativa do primeiro ao último dia, inclusive", () => {
  const campaign = {
    is_active: true,
    starts_on: "2026-08-10",
    ends_on: "2026-08-12"
  };

  assert.equal(isCampaignCurrentlyActive(campaign, "2026-08-09"), false);
  assert.equal(isCampaignCurrentlyActive(campaign, "2026-08-10"), true);
  assert.equal(isCampaignCurrentlyActive(campaign, "2026-08-12"), true);
  assert.equal(isCampaignCurrentlyActive(campaign, "2026-08-13"), false);
  assert.equal(
    isCampaignCurrentlyActive({ ...campaign, is_active: false }, "2026-08-11"),
    false
  );
});

test("o dia muda à meia-noite de Lisboa, no verão e no inverno", () => {
  assert.equal(getLisbonDate(new Date("2026-08-09T23:30:00Z")), "2026-08-10");
  assert.equal(getLisbonDate(new Date("2026-12-09T23:30:00Z")), "2026-12-09");
});

test("somar dias atravessa meses e a mudança da hora", () => {
  assert.equal(addDaysToDate("2026-12-31", 1), "2027-01-01");
  assert.equal(addDaysToDate("2026-03-28", 2), "2026-03-30");
  assert.equal(addDaysToDate("2026-03-01", -1), "2026-02-28");
});
