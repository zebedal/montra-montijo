import assert from "node:assert/strict";
import test from "node:test";

import {
  describeActivity,
  getChoosePlanPath,
  shouldSuggestFeaturedPlan
} from "../lib/monthly-report";

test("o relatório só sugere o Destaque quando a página gratuita já teve resultados", () => {
  const suggest = (pageViews: number, interactions: number) =>
    shouldSuggestFeaturedPlan({ plan: "free", pageViews, interactions });

  assert.equal(suggest(2, 0), false);
  assert.equal(suggest(4, 0), false);
  assert.equal(suggest(5, 0), true);
  assert.equal(suggest(3, 1), true);
});

test("quem já paga nunca recebe a sugestão do Destaque", () => {
  for (const plan of ["featured", "premium"] as const) {
    assert.equal(
      shouldSuggestFeaturedPlan({ plan, pageViews: 500, interactions: 50 }),
      false
    );
  }
});

test("a sugestão abre a escolha do plano do negócio certo", () => {
  assert.equal(
    getChoosePlanPath("abc-123"),
    "/area-cliente?escolher_plano=abc-123"
  );
});

test("a atividade respeita o singular e omite o que está a zero", () => {
  assert.equal(describeActivity(9, 2), "9 visualizações e 2 interações");
  assert.equal(describeActivity(1, 1), "1 visualização e 1 interação");
  assert.equal(describeActivity(5, 0), "5 visualizações");
});
