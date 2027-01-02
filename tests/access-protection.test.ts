import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

import {
  getClientAreaLoginPath,
  needsLogin
} from "../lib/auth/client-area-access";

/*
 * Estes testes leem os ficheiros do projeto. Garantem que as proteções da base
 * de dados não são desfeitas por uma migração ou por uma rota nova.
 */
const migrationsDir = "supabase/migrations";
const migrations = readdirSync(migrationsDir)
  .filter((file) => file.endsWith(".sql"))
  .sort()
  .map((file) => ({
    file,
    sql: readFileSync(join(migrationsDir, file), "utf8")
      .replace(/--.*$/gm, "")
      .toLowerCase()
  }));
const allSql = migrations.map(({ sql }) => sql).join("\n");
const planProtection = migrations.findIndex(({ file }) =>
  file.includes("protect_business_plans_and_media")
);

function readFiles(directory: string): { path: string; source: string }[] {
  return readdirSync(directory, { recursive: true, encoding: "utf8" })
    .filter((path) => /\.tsx?$/.test(path))
    .map((path) => ({
      path: join(directory, path),
      source: readFileSync(join(directory, path), "utf8")
    }));
}

test("todas as tabelas criadas nas migrações têm RLS ativa", () => {
  const tables = [
    ...allSql.matchAll(/create table (?:if not exists )?(?:public\.)?(\w+)/g)
  ].map((match) => match[1]);

  assert.ok(tables.length > 0);
  for (const table of tables) {
    assert.match(
      allSql,
      new RegExp(`alter table (?:public\\.)?${table}\\s+enable row level security`),
      table
    );
  }
});

test("as 10 tabelas que estavam expostas continuam protegidas", () => {
  for (const table of [
    "profiles",
    "categories",
    "events",
    "business_events",
    "business_drafts",
    "business_draft_images",
    "stripe_checkouts",
    "stripe_events",
    "subscriptions",
    "transactional_email_deliveries"
  ]) {
    assert.ok(
      allSql.includes(`alter table public.${table} enable row level security`),
      table
    );
  }
  assert.doesNotMatch(allSql, /disable row level security/);
});

test("o dono não pode mudar o plano, a subscrição, a visibilidade ou o dono", () => {
  assert.ok(planProtection >= 0);
  assert.match(
    migrations[planProtection].sql,
    /revoke insert, update on public\.businesses from anon, authenticated/
  );

  const laterSql = migrations
    .slice(planProtection)
    .map(({ sql }) => sql)
    .join("\n");
  const grants = [
    ...laterSql.matchAll(/grant ([^;]*?)on (?:table )?public\.businesses\s+to ([^;]*);/g)
  ].filter(
    ([, privileges, roles]) =>
      /anon|authenticated|public/.test(roles) &&
      !/^select \([^)]+\)\s*$/.test(privileges)
  );

  assert.ok(grants.length > 0);
  for (const [, privileges] of grants) {
    // Só "update (colunas)": sem lista de colunas, abria a tabela inteira.
    const columns = privileges.match(/^update \(([^)]+)\)\s*$/)?.[1];
    assert.ok(columns, privileges);

    for (const column of columns.split(",").map((name) => name.trim())) {
      assert.doesNotMatch(
        column,
        /^(id|user_id|plan|is_visible|stripe_subscription_id|subscription_status|cancel_at_period_end|current_period_end)$/
      );
    }
  }
});

test("a chave pública não lê os dados da subscrição nem apaga negócios", () => {
  const start = migrations.findIndex(({ file }) =>
    file.includes("hide_subscription_columns")
  );
  assert.ok(start >= 0);
  const laterSql = migrations.slice(start).map(({ sql }) => sql).join("\n");

  assert.match(
    laterSql,
    /revoke select on public\.businesses from anon, authenticated/
  );
  assert.match(
    laterSql,
    /revoke delete on public\.businesses from anon, authenticated/
  );
  for (const [, privileges] of laterSql.matchAll(
    /grant ([^;]*?)on (?:table )?public\.businesses\s+to ([^;]*);/g
  )) {
    assert.match(privileges, /^(select|update) \(/);
    assert.doesNotMatch(
      privileges,
      /stripe_subscription_id|subscription_status|cancel_at_period_end|current_period_end/
    );
  }
});

test("só o servidor pede os dados da subscrição", () => {
  for (const { path, source } of [
    ...readFiles("app"),
    ...readFiles("components"),
    ...readFiles("contexts"),
    ...readFiles("lib")
  ]) {
    for (const [query] of source.matchAll(
      /\bsupabase\s*\.from\("businesses"\)[^;]*;/g
    )) {
      assert.doesNotMatch(
        query,
        /select\(\s*["'`]\*|stripe_subscription_id|subscription_status|cancel_at_period_end|current_period_end/,
        path
      );
    }
  }
});

test("o dono não pode mudar o endereço da página na base de dados", () => {
  const changes = [
    ...allSql.matchAll(
      /(grant|revoke) update \(([^)]+)\)\s+on public\.businesses\s+(?:to|from) ([^;]*);/g
    )
  ].filter(
    ([, , columns, roles]) =>
      /\bslug\b/.test(columns) && roles.includes("authenticated")
  );

  // A última instrução é a que vale.
  assert.equal(changes.at(-1)?.[1], "revoke");
});

test("os ficheiros de cada negócio ficam presos à sua pasta", () => {
  const constraints = [
    "businesses_logo_path_check",
    "business_images_path_check",
    "business_campaigns_path_check"
  ];

  for (const constraint of constraints) {
    assert.ok(allSql.includes(`add constraint ${constraint}`), constraint);
    assert.ok(!allSql.includes(`drop constraint ${constraint}`), constraint);
  }
});

test("a chave que ignora as regras nunca chega ao browser", () => {
  for (const { path, source } of [
    ...readFiles("app"),
    ...readFiles("components"),
    ...readFiles("lib")
  ]) {
    if (/^\s*["']use client["']/.test(source)) {
      assert.doesNotMatch(source, /lib\/supabase\/admin/, path);
    }
  }
  assert.match(
    readFileSync("lib/supabase/admin.ts", "utf8"),
    /import ["']server-only["']/
  );
});

test("todas as tarefas automáticas exigem o segredo", () => {
  const crons = readFiles("app/api/cron");

  assert.ok(crons.length > 0);
  for (const { path, source } of crons) {
    assert.match(source, /CRON_SECRET/, path);
    assert.match(source, /status: 401/, path);
  }
});

test("todos os dados estruturados passam pela função que os protege", () => {
  for (const { path, source } of [
    ...readFiles("app"),
    ...readFiles("components")
  ]) {
    if (source.includes("application/ld+json")) {
      assert.match(source, /__html: serializeJsonLd\(/, path);
    }
  }
});

test("sem sessão, o login guarda a página pedida para voltar a ela", () => {
  const loginPath = getClientAreaLoginPath(
    "/area-cliente/pedidos-orcamento",
    "?estado=novo&pagina=2"
  );
  const url = new URL(loginPath, "https://www.montramontijo.pt");

  assert.equal(url.pathname, "/login");
  assert.equal(
    url.searchParams.get("next"),
    "/area-cliente/pedidos-orcamento?estado=novo&pagina=2"
  );
});

test("uma falha do serviço de sessões não obriga a novo login", () => {
  assert.equal(needsLogin(null), false);
  assert.equal(needsLogin({ status: 400 }), true);
  assert.equal(needsLogin({ status: 403 }), true);
  assert.equal(needsLogin({ status: 429 }), false);
  assert.equal(needsLogin({ status: 500 }), false);
  assert.equal(needsLogin({}), false);
});
