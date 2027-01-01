import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { getEventPeriod } from "../lib/events/event-period";
import { getLisbonDate } from "../lib/lisbon-date";
import { findEventEndDate } from "../lib/events/event-end-date";

const lastDay = (text: string, start: string) =>
  getLisbonDate(new Date(findEventEndDate(text, `${start}T00:00:00.000Z`)));

test("encontra o último dia nos textos da agenda", () => {
  const cases = [
    ["06 a 15 de janeiro de 2027 Rastreio", "2027-01-06", "2027-01-15"],
    ["4 de dezembro a 28 de fevereiro | 3ª a domingo", "2026-12-04", "2027-02-28"],
    ["05 e 06 fev. Sex e Sáb. 21h30", "2027-02-05", "2027-02-06"],
    ["De 27 de março até 2 de abril", "2027-03-27", "2027-04-02"],
    ["30 dez. 2026 a 3 jan. 2027", "2026-12-30", "2027-01-03"],
    ["1 - 3 maio", "2027-05-01", "2027-05-03"]
  ];

  for (const [text, start, end] of cases) {
    assert.equal(lastDay(text, start), end, text);
  }
});

test("na dúvida, o evento fica com um só dia", () => {
  const cases = [
    ["", "2027-02-14"],
    ["14 fev. Dom. 16h30", "2027-02-14"],
    ["Inscrições de 1 a 10 de fevereiro", "2027-02-14"],
    ["5 e 12 de fevereiro", "2027-02-05"],
    ["5 a 31 de fevereiro", "2027-02-05"],
    ["5 a 9 marcas expostas", "2027-03-05"],
    ["8 jan (sex) · 21h 5€", "2027-01-08"],
    ["15 a 3 de janeiro de 2027", "2027-01-15"]
  ];

  for (const [text, start] of cases) assert.equal(lastDay(text, start), start, text);
});

test("o último dia começa à meia-noite de Lisboa, mesmo com mudança da hora", () => {
  assert.equal(
    findEventEndDate("20 de março a 30 de abril", "2027-03-20T00:00:00.000Z"),
    "2027-04-29T23:00:00.000Z"
  );
});

test("só os eventos de vários dias mostram o período", () => {
  const start = "2026-12-04T00:00:00.000Z";

  assert.equal(getEventPeriod(start, start), null);
  assert.equal(
    getEventPeriod(start, "2027-02-28T00:00:00.000Z"),
    "04/12/2026 a 28/02/2027"
  );
});

test("a agenda e o sitemap mostram os eventos até ao último dia", () => {
  for (const path of ["lib/queries/getUpcomingEvents.ts", "app/sitemap.ts"]) {
    const source = readFileSync(path, "utf8");
    assert.match(source, /\.gte\(\s*"event_end_date"/, path);
    assert.doesNotMatch(source, /\.gte\(\s*"event_date"/, path);
  }
});
