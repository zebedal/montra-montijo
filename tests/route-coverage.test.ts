import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

const METHODS = "GET|POST|PUT|PATCH|DELETE";

/** As operações que um ficheiro de rota abre ao exterior. */
function getMethods(source: string) {
  return [
    ...source.matchAll(
      new RegExp(`export\\s+(?:async\\s+)?(?:function|const)\\s+(${METHODS})\\b`, "g")
    )
  ].map(([, method]) => method);
}

/**
 * As operações que um teste chama de verdade: as que usa depois de carregar a
 * rota com `loadModule`. Ler o código da rota ou repetir o nome não conta.
 */
function getTestedOperations(source: string) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "");
  return [
    ...code.matchAll(
      /const\s+(\w+|\{[^}]*\})\s*=\s*loadModule(?:(?!loadModule)[\s\S])*?\(\s*"(app\/[^"]+\/route\.ts)"\s*\)/g
    )
  ].flatMap(([, target, route]) => {
    const methods = METHODS.split("|");
    const used = target.startsWith("{")
      ? methods.filter(
          (method) =>
            new RegExp(`\\b${method}\\b`).test(target) &&
            new RegExp(`\\b${method}\\(`).test(code)
        )
      : methods.filter(
          (method) =>
            new RegExp(`\\b${target}\\.${method}\\b`).test(code) ||
            // Passada a uma função do teste, como em `run(reminders)`.
            new RegExp(`[(,]\\s*${target}\\s*[,)]`).test(code)
        );
    return used.map((method) => `${method} ${route}`);
  });
}

test("todas as operações do servidor têm um teste que as corre", () => {
  const tested = new Set(
    readdirSync("tests")
      .filter((file) => file.endsWith(".test.ts"))
      .flatMap((file) =>
        getTestedOperations(readFileSync(`tests/${file}`, "utf8"))
      )
  );
  const routes = readdirSync("app", { recursive: true, encoding: "utf8" })
    .map((file) => `app/${file.replaceAll("\\", "/")}`)
    .filter((file) => file.endsWith("/route.ts"));
  const operations = routes.flatMap((route) => {
    const methods = getMethods(readFileSync(route, "utf8"));
    assert.ok(methods.length > 0, `Não encontrei as operações de ${route}.`);
    return methods.map((method) => `${method} ${route}`);
  });

  assert.ok(operations.length > 0);
  assert.deepEqual(
    operations.filter((operation) => !tested.has(operation)),
    [],
    "Falta testar estas operações. Carrega a rota com loadModule e chama-a: ver «Antes de entregar» em AGENTS.md."
  );
});

test("a verificação não se deixa enganar por um teste que não corre a rota", () => {
  const route = "app/api/exemplo/route.ts";
  const load = `const rota = loadModule<Route>("${route}");`;
  assert.deepEqual(getTestedOperations(`readFileSync("${route}"); rota.POST()`), []);
  assert.deepEqual(getTestedOperations(load), []);
  assert.deepEqual(getTestedOperations(`${load} rota.POST(pedido);`), [
    `POST ${route}`
  ]);
  assert.deepEqual(
    getMethods("export const POST = proteger(f); export async function GET() {}"),
    ["POST", "GET"]
  );
});
