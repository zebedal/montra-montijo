import assert from "node:assert/strict";
import test from "node:test";

import { getLocalTitle } from "../lib/local-title";
import { formatWeekend, getWeekend } from "../lib/weekend";

test("não repete Montijo no título", () => {
  assert.equal(getLocalTitle("OralMED Montijo"), "OralMED Montijo");
  assert.equal(getLocalTitle("Farmácia MONTIJO Centro"), "Farmácia MONTIJO Centro");
  assert.equal(getLocalTitle("Glow Lounge "), "Glow Lounge no Montijo");
  assert.equal(
    getLocalTitle("Electro Canalizadora Montijense"),
    "Electro Canalizadora Montijense no Montijo"
  );
});

test("à semana aponta para o fim de semana seguinte", () => {
  // 31/12/2026 é quinta-feira.
  assert.deepEqual(getWeekend("2026-12-31"), {
    start: "2027-01-01",
    end: "2027-01-03"
  });
  assert.deepEqual(getWeekend("2027-01-04"), {
    start: "2027-01-08",
    end: "2027-01-10"
  });
});

test("durante o fim de semana deixa de mostrar os dias que já passaram", () => {
  assert.deepEqual(getWeekend("2027-01-08"), {
    start: "2027-01-08",
    end: "2027-01-10"
  });
  assert.deepEqual(getWeekend("2027-01-09"), {
    start: "2027-01-09",
    end: "2027-01-10"
  });
  assert.deepEqual(getWeekend("2027-01-10"), {
    start: "2027-01-10",
    end: "2027-01-10"
  });
});

test("escreve as datas do fim de semana por extenso", () => {
  assert.equal(
    formatWeekend({ start: "2027-01-08", end: "2027-01-10" }),
    "8 a 10 de janeiro"
  );
  assert.equal(
    formatWeekend({ start: "2027-01-29", end: "2027-01-31" }),
    "29 a 31 de janeiro"
  );
  assert.equal(
    formatWeekend({ start: "2027-04-30", end: "2027-05-02" }),
    "30 de abril a 2 de maio"
  );
  assert.equal(
    formatWeekend({ start: "2027-01-10", end: "2027-01-10" }),
    "10 de janeiro"
  );
});
