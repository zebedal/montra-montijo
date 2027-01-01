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
    )
    // O mesmo para os gatilhos de `auth.users`: um `drop` tirava o de outro site.
    .replace(
      /(\btrigger\s+(?:if exists\s+)?)(?:"([^"]+)"|(\w+))(?=\s[^;]*?\bon\s+auth\.users\b|\s+on\s+auth\.users\b)/gi,
      (match, start: string, quoted?: string, plain?: string) =>
        /^(?:language|as)$/i.test(plain ?? "")
          ? match
          : `${start}"${quoted ?? plain}_${schema}"`
    )
    /*
     * O gatilho dos registos só nasce em `2-contas-comuns.sql`, com a função que
     * não trava os outros sites.
     */
    .replace(
      /\bcreate\s+(?:or\s+replace\s+)?trigger\s+"[^"]+"[^;]*?\bon\s+auth\.users\b[^;]*?\bhandle_new_user\s*\(\s*\)\s*;/gi,
      "-- Gatilho de auth.users: ver supabase/partilhada/2-contas-comuns.sql."
    )
    // As pastas podem já existir, criadas em `1-novo-schema.sql`.
    .replace(
      /\binsert\s+into\s+storage\.buckets\s*\(([^)]*)\)[^;]*;/gi,
      (statement, list: string) => {
        if (/\bon\s+conflict\b/i.test(statement)) return statement;
        const updates = list
          .split(",")
          .map((column) => column.trim())
          .filter((column) => column !== "id")
          .map((column) => `${column} = excluded.${column}`);
        return `${statement.slice(0, -1).trimEnd()}\non conflict (id) do update set ${updates.join(", ")};`;
      }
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
    // Em `storage.buckets`, `public` é a coluna que diz se a pasta é pública.
    .replace(/\binsert\s+into\s+storage\.buckets\s*\([^)]*\)/gi, "")
    .replace(/(?<!\.)"?\bpublic\b"?\s*=\s*(?:true|false|excluded\."?public\b"?)/gi, "")
    .split("\n")
    .filter((line) =>
      /\bpublic\b/i.test(
        line
          // Em `from public, anon` e `to public;`, é o papel com toda a gente.
          .replace(/(?<!search_path\s)\b(?:from|to)\s+public(?=\s*(?:[,;]|$))/gi, "")
          // O nome de uma regra é só texto.
          .replace(/\bpolicy\s+(?:if exists\s+)?"[^"]+"/gi, "")
      )
    )
    .map((line) => line.trim());
}

const TARGET =
  /\b(?:(?:create|alter|drop)\s+(?:table|view|type|sequence)|insert\s+into|delete\s+from|truncate\s+table|^\s*update|references|(?:create(?:\s+or\s+replace)?|alter|drop)\s+function|execute\s+function|create(?:\s+or\s+replace)?\s+trigger\s+[^;]+?\s+on|(?:policy\s+(?:if\s+exists\s+)?"[^"]+"|index(?:\s+concurrently)?(?:\s+if\s+not\s+exists)?\s+\w+)\s+on)\s+(?:if\s+(?:not\s+)?exists\s+)?(?:only\s+)?([\w".%]+)/gim;

/** Tabelas e funções sem schema à frente: iam parar ao `public`. */
export function findUnqualifiedTargets(sql: string) {
  const code = stripComments(sql);
  // As tabelas temporárias não pertencem a nenhum schema.
  const temporary = new Set(
    [
      ...code.matchAll(
        /\bcreate\s+temp(?:orary)?\s+table\s+(?:if\s+not\s+exists\s+)?(\w+)/gi
      )
    ].map(([, name]) => name.toLowerCase())
  );

  return [...code.matchAll(TARGET)]
    .filter(
      ([, name]) =>
        !name.includes(".") &&
        !name.startsWith("%") &&
        !temporary.has(name.toLowerCase())
    )
    .map(([statement]) => statement.replace(/\s+/g, " "));
}
