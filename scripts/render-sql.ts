import { readdirSync, readFileSync } from "node:fs";

import {
  findPublicReferences,
  findUnqualifiedTargets,
  renderSqlForSchema
} from "../lib/supabase/schema-sql";

/*
 * Escreve no ecrã o SQL do repositório convertido para outro schema. Não se liga
 * a nenhuma base de dados. Ver `docs/base-de-dados-partilhada.md`.
 *
 *   yarn -s tsx scripts/render-sql.ts <schema> [ficheiro.sql ...]
 */
const MIGRATIONS = "supabase/migrations";
const [schema, ...files] = process.argv.slice(2);

if (!schema) {
  console.error("Uso: render-sql.ts <schema> [ficheiro.sql ...]");
  process.exit(1);
}

const sources = files.length
  ? files
  : readdirSync(MIGRATIONS)
      .filter((file) => file.endsWith(".sql"))
      .sort()
      .map((file) => `${MIGRATIONS}/${file}`);

const rendered = sources.map((file) => {
  const sql = renderSqlForSchema(readFileSync(file, "utf8"), schema);
  const problems = [
    ...(schema === "public" ? [] : findPublicReferences(sql)),
    ...findUnqualifiedTargets(sql)
  ];

  if (problems.length > 0) {
    console.error(`${file} ficava preso a public:\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }

  return `-- ${file}\n${sql}`;
});

process.stdout.write(rendered.join("\n"));
