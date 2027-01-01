import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

import { joinAuthTemplates } from "../lib/emails/shared-auth-template";
import { getBucketName, parseSchema } from "../lib/supabase/config";
import {
  findPublicReferences,
  findUnqualifiedTargets,
  renderSqlForSchema
} from "../lib/supabase/schema-sql";

const SCHEMA = "outra_terra";
const sqlFiles = ["supabase/migrations", "supabase/partilhada"].flatMap(
  (folder) =>
    readdirSync(folder)
      .filter((file) => file.endsWith(".sql"))
      .map((file) => ({
        file,
        sql: readFileSync(`${folder}/${file}`, "utf8")
      }))
);

test("sem configuração, o schema e as pastas de imagens são os de sempre", () => {
  for (const value of [undefined, "", "  ", "public"]) {
    const schema = parseSchema(value);
    assert.equal(schema, "public");
    assert.equal(getBucketName("business-media", schema), "business-media");
  }
});

test("outro schema tem pastas de imagens próprias e um nome seguro", () => {
  assert.equal(
    getBucketName("business-media", parseSchema(SCHEMA)),
    "outra-terra-business-media"
  );
  for (const name of ["Outra", "a-b", "a.b", "auth", "storage", "pg_x", "1a"]) {
    assert.throws(() => parseSchema(name), /inválido/, name);
  }
});

/** Num processo à parte, porque o schema é lido quando o ficheiro carrega. */
function readRequest(schema: string) {
  const code = `
    const { db, loadModule } = require("./tests/helpers/server.ts");
    let seen;
    db.handle = async (request) => {
      seen = request.headers.get("accept-profile");
      return Response.json([]);
    };
    const { supabaseAdmin } = loadModule("lib/supabase/admin.ts");
    const { getPublicStorageUrl } = loadModule("lib/helpers.ts");
    supabaseAdmin.from("businesses").select("id").then(() =>
      console.log(seen, getPublicStorageUrl("a.webp"))
    );`;
  return execFileSync("node", ["--import", "tsx", "-e", code], {
    encoding: "utf8",
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_SCHEMA: schema }
  }).trim();
}

test("os pedidos e as imagens usam o schema configurado", () => {
  assert.match(readRequest(""), /^public .*\/public\/business-media\/a\.webp$/);
  assert.match(
    readRequest(SCHEMA),
    /^outra_terra .*\/public\/outra-terra-business-media\/a\.webp$/
  );
});

test("todas as ligações e pastas de imagens seguem a configuração", () => {
  const files = ["app", "components", "lib", "scripts"]
    .flatMap((folder) =>
      readdirSync(folder, { recursive: true, encoding: "utf8" }).map(
        (path) => `${folder}/${path}`
      )
    )
    .filter((file) => /\.tsx?$/.test(file))
    .concat("proxy.ts");
  const connections = files.filter((file) => {
    const source = readFileSync(file, "utf8");

    if (!/^lib\/supabase\/(?:config|schema-sql)\.ts$/.test(file)) {
      assert.doesNotMatch(source, /business-media|category-hero/, file);
    }
    return /import \{[^}]*\bcreate\w*Client\b[^}]*\} from "@supabase\//.test(source);
  });

  // Uma ligação nova sem o schema lia e escrevia nos dados de outro site.
  assert.ok(connections.length >= 5);
  for (const file of connections) {
    assert.match(readFileSync(file, "utf8"), /db: \{ schema: DB_SCHEMA \}/, file);
  }
});

test("todo o SQL se aplica a qualquer schema, sem ficar preso a public", () => {
  // Sem contar migrações: cada montra tem as suas.
  assert.ok(sqlFiles.some(({ file }) => file === "2-contas-comuns.sql"));
  assert.ok(sqlFiles.length > 2);

  for (const { file, sql } of sqlFiles) {
    const rendered = renderSqlForSchema(sql, SCHEMA);

    assert.equal(renderSqlForSchema(sql, "public"), sql, file);
    assert.deepEqual(findPublicReferences(rendered), [], file);
    assert.deepEqual(findUnqualifiedTargets(rendered), [], file);
    assert.doesNotMatch(rendered, /'(?:business-media|category-hero)'/, file);

    // As regras dos ficheiros são comuns: cada site precisa de nomes seus.
    for (const [statement] of rendered.matchAll(
      /policy [^;]*?on\s+storage\.objects/gi
    )) {
      assert.match(statement, /\(outra_terra\)"/, file);
    }
  }
});

test("o teste apanha SQL que ficaria no schema errado", () => {
  assert.equal(findPublicReferences("select * from public.x;").length, 1);
  assert.equal(findPublicReferences("set search_path to public;").length, 1);
  assert.deepEqual(
    findPublicReferences("revoke all on a.b from public, anon; -- public.x"),
    []
  );
  for (const sql of [
    "create table if not exists lojas (id int);",
    "alter table lojas add x int;",
    "insert into lojas values (1);",
    "create unique index a on lojas (id);",
    'create policy "x" on lojas for select using (true);',
    "create or replace function f() returns int",
    "update lojas set x = 1;",
    "create trigger t before insert or update on lojas for each row"
  ]) {
    assert.equal(findUnqualifiedTargets(sql).length, 1, sql);
  }
});

test("o SQL de partida converte-se sem mexer no que é dos outros sites", () => {
  const rendered = renderSqlForSchema(
    `insert into storage.buckets (id, name, public, file_size_limit)
     values ('business-media', 'business-media', true, 5);
     create temp table seed (id int);
     insert into seed values (1);
     drop table seed;
     create function public.handle_new_user() returns trigger
     language plpgsql as $$ begin return new; end $$;
     drop trigger if exists on_auth_user_created on auth.users;
     create trigger on_auth_user_created after insert on auth.users
       for each row execute function public.handle_new_user();
     create trigger outro after update on auth.users
       for each row execute function public.outra();
     create trigger local before update on public.events
       for each row execute function public.outra();`,
    SCHEMA
  );

  assert.deepEqual(findPublicReferences(rendered), []);
  assert.deepEqual(findUnqualifiedTargets(rendered), []);
  assert.match(
    rendered,
    /true, 5\)\non conflict \(id\) do update set name = excluded\.name, public = excluded\.public, file_size_limit = excluded\.file_size_limit;/
  );
  assert.match(rendered, /returns trigger\s+language plpgsql/);
  assert.match(
    rendered,
    /drop trigger if exists "on_auth_user_created_outra_terra" on auth\.users/
  );
  assert.doesNotMatch(rendered, /create trigger "?on_auth_user_created/);
  assert.match(rendered, /create trigger "outro_outra_terra" after update/);
  assert.match(rendered, /create trigger local before update on outra_terra\.events/);
});

test("o modelo de email comum escolhe o site pelo endereço de retorno", () => {
  const joined = joinAuthTemplates([
    { siteUrl: "https://www.a.pt", content: "A" },
    { siteUrl: "https://www.bb.pt/", content: "B" },
    { siteUrl: "https://c.pt", content: "C" }
  ]);

  assert.equal(
    joined,
    '{{ if eq (printf "%.18s" .RedirectTo) "https://www.bb.pt/" }}B' +
      '{{ else if eq (printf "%.13s" .RedirectTo) "https://c.pt/" }}C' +
      "{{ else }}A{{ end }}"
  );
  assert.equal(
    joinAuthTemplates([{ siteUrl: "https://www.a.pt", content: "A" }]),
    "A"
  );
  assert.throws(() => joinAuthTemplates([]));
});

test("o registo diz em que site nasceu a conta", () => {
  assert.match(
    readFileSync("components/auth/AuthPage.tsx", "utf8"),
    /data: \{ db_schema: DB_SCHEMA \}/
  );
});
