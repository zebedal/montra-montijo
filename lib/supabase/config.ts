/**
 * Em que área (schema) da base de dados estão as tabelas deste site. Sem
 * `NEXT_PUBLIC_SUPABASE_SCHEMA`, é a `public`. Só se muda quando o projeto
 * Supabase serve mais do que um site: ver `docs/base-de-dados-partilhada.md`.
 */
export const DEFAULT_SCHEMA = "public";

/** Curto, para caber nos nomes das regras de acesso (63 caracteres). */
const SCHEMA_NAME = /^[a-z][a-z0-9_]{0,29}$/;
const RESERVED_SCHEMAS = /^(pg_.*|auth|storage|extensions|graphql.*|realtime|vault|information_schema)$/;

export function parseSchema(value: string | undefined) {
  const schema = value?.trim() || DEFAULT_SCHEMA;

  if (!SCHEMA_NAME.test(schema) || RESERVED_SCHEMAS.test(schema)) {
    throw new Error(`Nome de schema inválido: ${schema}`);
  }

  return schema;
}

/**
 * Os ficheiros são comuns a todo o projeto Supabase, por isso cada schema tem
 * as suas pastas: `business-media` em `public`, `outra-business-media` em `outra`.
 */
export function getBucketName(bucket: string, schema: string) {
  return schema === DEFAULT_SCHEMA
    ? bucket
    : `${schema.replaceAll("_", "-")}-${bucket}`;
}

/** O tipo fica "public" porque o cliente do Supabase o usa em todo o código. */
export const DB_SCHEMA = parseSchema(
  process.env.NEXT_PUBLIC_SUPABASE_SCHEMA
) as typeof DEFAULT_SCHEMA;
export const MEDIA_BUCKET = getBucketName("business-media", DB_SCHEMA);
export const CATEGORY_HERO_BUCKET = getBucketName("category-hero", DB_SCHEMA);
