import { DEFAULT_SCHEMA, getBucketName, parseSchema } from "./config";

const BUCKETS = ["business-media", "category-hero"];

/**
 * Os ficheiros SQL do repositório estão escritos para `public`. Esta função
 * devolve o mesmo SQL para outro schema, sem tocar no que é comum a todo o
 * projeto Supabase: as contas (`auth`) e a tabela de ficheiros (`storage`).
 */
export function renderSqlForSchema(sql: string, targetSchema: string) {
  const schema = parseSchema(targetSchema);
  if (schema === DEFAULT_SCHEMA) return sql;

  let result = sql
    .replace(/\bpublic\./g, `${schema}.`)
    .replace(/(\bschema\s+(?:if not exists\s+)?)public\b/gi, `$1${schema}`)
    .replace(/(\bsearch_path\s*(?:=|to)\s*)public\b/gi, `$1${schema}`)
    .replace(/'public'/g, `'${schema}'`)
    /*
     * As regras de `storage.objects` são de todos os sites. Com o mesmo nome, a
     * segunda apagava a primeira.
     */
    .replace(
      /(\bpolicy\s+(?:if exists\s+)?")([^"]+)("\s+on\s+storage\.objects\b)/gi,
      `$1$2 (${schema})$3`
    );

  for (const bucket of BUCKETS) {
    result = result.replaceAll(`'${bucket}'`, `'${getBucketName(bucket, schema)}'`);
  }

  return result;
}

function stripComments(sql: string) {
  return sql.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--.*$/gm, "");
}

/** O que ainda prende a `public` um SQL já convertido para outro schema. */
export function findPublicReferences(sql: string) {
  return stripComments(sql)
    .split("\n")
    .filter((line) =>
      /\bpublic\b/i.test(
        line
          // Em `from public, anon` e `to public;`, é o papel com toda a gente.
          .replace(/(?<!search_path\s)\b(?:from|to)\s+public(?=\s*(?:[,;]|$))/gi, "")
          // O nome de uma regra é só texto.
          .replace(/\bpolicy\s+(?:if exists\s+)?"[^"]+"/gi, "")
          // A coluna de `storage.buckets` que diz se a pasta é pública.
          .replace(/\bset "public" = true$/, "")
      )
    )
    .map((line) => line.trim());
}

const TARGET =
  /\b(?:(?:create|alter|drop)\s+(?:table|view|type|sequence)|insert\s+into|delete\s+from|truncate\s+table|^\s*update|references|(?:create(?:\s+or\s+replace)?|alter|drop)\s+function|execute\s+function|create(?:\s+or\s+replace)?\s+trigger\s+[^;]+?\s+on|(?:policy\s+(?:if\s+exists\s+)?"[^"]+"|index(?:\s+concurrently)?(?:\s+if\s+not\s+exists)?\s+\w+)\s+on)\s+(?:if\s+(?:not\s+)?exists\s+)?(?:only\s+)?([\w".%]+)/gim;

/** Tabelas e funções sem schema à frente: iam parar ao `public`. */
export function findUnqualifiedTargets(sql: string) {
  return [...stripComments(sql).matchAll(TARGET)]
    .filter(([, name]) => !name.includes(".") && !name.startsWith("%"))
    .map(([statement]) => statement.replace(/\s+/g, " "));
}
