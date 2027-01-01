import assert from "node:assert/strict";
import test from "node:test";

import {
  describeActivity,
  getChoosePlanPath,
  getMonthlyReportSuggestion,
  hasActivityToReport,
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

const completePage = {
  hasContact: true,
  hasHours: true,
  hasLogo: true,
  images: 3,
  descriptionLength: 200,
  pageViews: 20,
  interactions: 2,
  directionsClicks: 0
};

test("o relatório só sai quando há alguma coisa para contar", () => {
  assert.equal(hasActivityToReport(0, 0), false);
  assert.equal(hasActivityToReport(4, 0), false);
  assert.equal(hasActivityToReport(5, 0), true);
  assert.equal(hasActivityToReport(1, 1), true);
});

test("o relatório sugere só o que falta na página, pela ordem de importância", () => {
  const suggest = (changes: Partial<typeof completePage>) =>
    getMonthlyReportSuggestion({ ...completePage, ...changes })?.ctaLabel;

  assert.equal(suggest({}), undefined);
  assert.equal(
    suggest({ hasContact: false, hasHours: false }),
    "Adicionar contactos"
  );
  assert.equal(suggest({ hasHours: false, images: 0 }), "Adicionar horário");
  assert.equal(suggest({ images: 0 }), "Adicionar fotografias");
  assert.equal(
    suggest({ images: 1, directionsClicks: 2 }),
    "Adicionar fotografia"
  );
  assert.equal(suggest({ images: 1 }), undefined);
  assert.equal(suggest({ descriptionLength: 0 }), "Completar descrição");
  assert.equal(suggest({ hasLogo: false }), "Adicionar logótipo");
  assert.equal(suggest({ interactions: 0 }), "Rever contactos");
});
