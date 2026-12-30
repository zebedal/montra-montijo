import assert from "node:assert/strict";
import test from "node:test";

import {
  compareByPlanAndName,
  compareSearchResults,
  splitListingPage
} from "../lib/business-listing";
import type { BusinessPlan } from "../lib/business-plan";

const business = (plan: BusinessPlan, name: string, relevance = 0) => ({
  plan,
  name,
  relevance
});

test("a ordem é Premium, Destaque e Gratuito, em qualquer combinação", () => {
  const expected = ["premium", "featured", "free"];
  const plans: BusinessPlan[][] = [
    ["free", "featured", "premium"],
    ["featured", "free", "premium"],
    ["premium", "free", "featured"]
  ];

  for (const order of plans) {
    assert.deepEqual(
      order
        .map((plan) => business(plan, "Igual"))
        .sort(compareByPlanAndName)
        .map(({ plan }) => plan),
      expected
    );
  }
});

test("no mesmo plano, a ordem é alfabética em português", () => {
  assert.deepEqual(
    [business("free", "Zé"), business("free", "Ágata"), business("free", "Bia")]
      .sort(compareByPlanAndName)
      .map(({ name }) => name),
    ["Ágata", "Bia", "Zé"]
  );
});

test("na pesquisa, a relevância conta mais do que o plano", () => {
  assert.deepEqual(
    [
      business("free", "Gratuito igual", 90),
      business("premium", "Premium pouco relevante", 10),
      business("featured", "Destaque igual", 90),
      business("free", "Gratuito exato", 140)
    ]
      .sort(compareSearchResults)
      .map(({ name }) => name),
    [
      "Gratuito exato",
      "Destaque igual",
      "Gratuito igual",
      "Premium pouco relevante"
    ]
  );
});

test("percorrer todas as páginas mostra cada negócio uma única vez", () => {
  const limit = 12;

  for (const paidCount of [0, 1, 11, 12, 13, 24, 30]) {
    for (const freeCount of [0, 1, 12, 47]) {
      const all = [
        ...Array.from({ length: paidCount }, (_, i) => `pago-${i}`),
        ...Array.from({ length: freeCount }, (_, i) => `gratuito-${i}`)
      ];
      const seen: string[] = [];

      for (let page = 1; page <= Math.ceil(all.length / limit); page += 1) {
        const part = splitListingPage({ page, limit, paidCount });
        const items = [
          ...all.slice(0, paidCount).slice(part.paidStart, part.paidEnd),
          ...all
            .slice(paidCount)
            .slice(part.freeFrom, part.freeFrom + part.freeLimit)
        ];

        assert.ok(items.length <= limit);
        seen.push(...items);
      }

      assert.deepEqual(seen, all, `${paidCount} pagos, ${freeCount} gratuitos`);
    }
  }
});
