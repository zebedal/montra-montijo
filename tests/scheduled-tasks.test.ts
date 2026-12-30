import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const { crons } = JSON.parse(readFileSync("vercel.json", "utf8")) as {
  crons: { path: string; schedule: string }[];
};

test("os eventos da Câmara são importados uma vez por dia", () => {
  const schedules = crons
    .filter(({ path }) => path === "/api/cron/sync-montijo-events")
    .map(({ schedule }) => schedule);

  assert.equal(schedules.length, 1);
  assert.match(schedules[0], /^\d+ \d+ \* \* \*$/);
});

test("cada tarefa agendada existe, responde a GET e exige o segredo", () => {
  for (const { path } of crons) {
    const file = `app${path}/route.ts`;
    assert.ok(existsSync(file), `${path} não existe`);

    const source = readFileSync(file, "utf8");
    assert.match(source, /export async function GET\(/, path);
    assert.match(source, /CRON_SECRET/, path);
  }
});

test("nenhuma tarefa corre mais de uma vez por dia, o limite do plano Hobby", () => {
  for (const { path, schedule } of crons) {
    assert.match(schedule, /^\d+ \d+ /, path);
  }
});
