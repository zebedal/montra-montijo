import assert from "node:assert/strict";
import test from "node:test";

import { createDailyRange } from "../lib/business-statistics-core";
import { canDeleteDraftImage } from "../lib/draft-image-cleanup";
import { fetchAllRows } from "../lib/fetch-all-rows";

test("as estatísticas não ficam cortadas nas 1000 linhas do Supabase", async () => {
  for (const total of [0, 999, 1000, 2500]) {
    const rows = Array.from({ length: total }, (_, index) => index);
    const result = await fetchAllRows(async (from, to) => ({
      data: rows.slice(from, Math.min(to + 1, from + 1000)),
      error: null
    }));

    assert.deepEqual(result.data, rows);
  }
});

test("um erro a meio da leitura é comunicado", async () => {
  const failure = new Error("falhou");
  const result = await fetchAllRows<number>(async (from) =>
    from === 0
      ? { data: Array.from({ length: 1000 }, () => 1), error: null }
      : { data: null, error: failure }
  );

  assert.equal(result.error, failure);
});

test("o gráfico termina sempre no dia de hoje em Lisboa", () => {
  // 00:30 de 10 de agosto em Lisboa, ainda dia 9 em UTC.
  const days = createDailyRange(7, new Date("2026-08-09T23:30:00Z"));

  assert.equal(days.length, 7);
  assert.equal(days[0].date, "2026-08-04");
  assert.equal(days.at(-1)?.date, "2026-08-10");
  assert.equal(new Set(days.map(({ date }) => date)).size, 7);
});

test("a limpeza poupa imagens recentes e rascunhos por publicar", () => {
  const cutoff = new Date("2026-08-10T00:00:00Z");
  const old = "2026-08-01T00:00:00.000Z";
  const recent = "2026-08-10T12:00:00+00:00";
  const canDelete = (
    draft_id: string,
    created_at: string,
    finalized_at: string | null
  ) =>
    canDeleteDraftImage(
      { draft_id, created_at, finalized_at },
      new Set(["existe"]),
      cutoff
    );

  assert.equal(canDelete("existe", old, old), true);
  assert.equal(canDelete("apagado", old, null), true);
  assert.equal(canDelete("existe", old, null), false);
  assert.equal(canDelete("existe", old, recent), false);
  // Carregada agora, antes de o rascunho ser guardado.
  assert.equal(canDelete("ainda-nao-guardado", recent, null), false);
});
