type Row = Record<string, unknown>;
type Failure = { method: string; table: string };

/** As regras de unicidade de que o código depende, iguais às de produção. */
const UNIQUE: Record<string, string[][]> = {
  businesses: [["id"], ["slug"], ["category_id", "name"]],
  business_faqs: [["business_id", "position"]],
  business_services: [["business_id", "position"]],
  business_hours: [["business_id", "day", "period_order"]],
  business_specialties: [["business_id", "specialty_id"]],
  business_service_areas: [["business_id", "area_slug"]],
  events: [["source_guid"], ["slug"]],
  stripe_checkouts: [["session_id"]],
  transactional_email_deliveries: [["business_id", "email_type"]],
  store_subscriptions: [["user_id", "product_id"], ["business_id"]]
};

/** Pagamentos iniciados: a base de dados recusa apagar aquilo a que apontam. */
const CHECKOUT_LINKS: Record<string, string> = {
  businesses: "business_id",
  business_drafts: "draft_id"
};

/** As colunas que apontam para a conta e levam a linha com ela. */
const USER_COLUMNS = ["user_id", "owner_user_id", "claimant_user_id"];

const MAX_SPECIALTIES = 4;

/** Em `businesses`, a chave pública não lê estas colunas, nem como filtro. */
const SERVER_ONLY =
  /stripe_subscription_id|subscription_status|cancel_at_period_end|current_period_end/;

function splitList(value: string) {
  const parts: string[] = [];
  let depth = 0;
  let quoted = false;
  let current = "";
  for (const char of value) {
    if (char === '"') quoted = !quoted;
    else if (char === "," && depth === 0 && !quoted) {
      parts.push(current);
      current = "";
      continue;
    } else if (char === "(" && !quoted) depth += 1;
    else if (char === ")" && !quoted) depth -= 1;
    current += char;
  }
  if (current) parts.push(current);
  return parts;
}

/** `*` ou `%` valem qualquer texto; uma barra antes de um sinal tira-lhe o efeito. */
function matchesPattern(value: string, pattern: string, flags = "") {
  const source = pattern
    .replace(/^"|"$/g, "")
    .replace(/\\?[^\\]/g, (part) => {
      if (part === "%" || part === "*") return ".*";
      return part.at(-1)!.replace(/[.*+?^${}()|[\]\\/-]/, "\\$&");
    });
  return new RegExp(`^${source}$`, `s${flags}`).test(value);
}

function compare(value: unknown, operator: string, expected: string): boolean {
  if (operator.startsWith("not.")) {
    return !compare(value, operator.slice(4), expected);
  }
  if (operator === "is") {
    return String(value ?? null) === expected;
  }
  if (value === null || value === undefined) return false;
  if (operator === "in") {
    return splitList(expected.slice(1, -1))
      .map((item) => item.replace(/^"|"$/g, ""))
      .includes(String(value));
  }
  if (operator === "like") return matchesPattern(String(value), expected);
  if (operator === "ilike") return matchesPattern(String(value), expected, "i");
  const isNumber = typeof value === "number";
  const left = isNumber ? value : String(value);
  const right = isNumber ? Number(expected) : expected;
  switch (operator) {
    case "eq":
      return left === right;
    case "neq":
      return left !== right;
    case "lt":
      return left < right;
    case "lte":
      return left <= right;
    case "gt":
      return left > right;
    case "gte":
      return left >= right;
    default:
      throw new Error(`Filtro por simular: ${operator}`);
  }
}

function matchesCondition(row: Row, condition: string): boolean {
  const group = condition.match(/^(and|or)\((.*)\)$/);
  if (group) {
    const parts = splitList(group[2]);
    return group[1] === "and"
      ? parts.every((part) => matchesCondition(row, part))
      : parts.some((part) => matchesCondition(row, part));
  }
  const [, column, operator, value] = condition.match(
    /^(\w+)\.((?:not\.)?\w+)\.(.*)$/
  )!;
  return compare(row[column], operator, value);
}

/** O essencial do PostgREST, a API que o cliente do Supabase usa. */
export class FakeDatabase {
  private tables = new Map<string, Row[]>();
  private failures: Failure[] = [];

  /** As funções SQL, que cada teste define com a resposta que precisa. */
  functions: Record<string, (params: Row) => unknown> = {};

  reset() {
    this.tables.clear();
    this.functions = {};
    this.failures = [];
  }

  rows<T = Row>(table: string) {
    if (!this.tables.has(table)) this.tables.set(table, []);
    return this.tables.get(table) as T[];
  }

  add(table: string, ...rows: Row[]) {
    this.rows(table).push(...rows);
  }

  /** O próximo pedido deste tipo a esta tabela falha, como sem ligação. */
  failNext(method: "GET" | "POST" | "PATCH" | "DELETE", table: string) {
    this.failures.push({ method, table });
  }

  async handle(request: Request) {
    const url = new URL(request.url);
    const table = url.pathname.replace("/rest/v1/", "");
    const { method } = request;
    if (
      table === "businesses" &&
      request.headers.get("apikey") !== "service" &&
      (method === "DELETE" || SERVER_ONLY.test(url.search))
    ) {
      return Response.json(
        { code: "42501", message: "permission denied for table businesses" },
        { status: 403 }
      );
    }
    const failure = this.failures.findIndex(
      (item) => item.method === method && item.table === table
    );
    if (failure >= 0) {
      this.failures.splice(failure, 1);
      return Response.json({ message: "falha simulada" }, { status: 400 });
    }

    if (table.startsWith("rpc/")) {
      const run = this.functions[table.slice(4)];
      if (!run) {
        return Response.json(
          { code: "PGRST202", message: `Função por simular: ${table}` },
          { status: 404 }
        );
      }
      const answer = run((await request.json()) as Row);
      // Uma função que recusa o pedido devolve ela própria a resposta.
      return answer instanceof Response
        ? answer
        : Response.json(answer ?? null);
    }

    const prefer = request.headers.get("prefer") ?? "";
    const filters = [...url.searchParams].filter(
      ([key]) =>
        ![
          "select",
          "order",
          "limit",
          "offset",
          "columns",
          "on_conflict"
        ].includes(key)
    );
    const select = url.searchParams.get("select") ?? "";
    const isMatch = (row: Row) =>
      filters.every(([key, value]) => {
        // Por exemplo, `business_images.url`: basta uma linha ligada a esta.
        const [child, column] = key.split(".");
        if (column) {
          // Ou, em `category:categories!inner(slug)`, a linha a que esta aponta.
          const parent = this.parents(select).find(({ name }) => name === child);
          if (parent) {
            return this.rows(parent.table).some(
              (item) =>
                item.id === row[parent.column] &&
                matchesCondition(item, `${column}.${value}`)
            );
          }
          return this.rows(child).some(
            (item) =>
              item.business_id === row.id &&
              matchesCondition(item, `${column}.${value}`)
          );
        }
        return matchesCondition(
          row,
          key === "or" || key === "and" ? `${key}${value}` : `${key}.${value}`
        );
      });
    const rows = this.rows(table);
    let result: Row[];

    if (method === "GET" || method === "HEAD") {
      result = rows.filter(isMatch);
    } else if (method === "POST") {
      const body = (await request.json()) as Row | Row[];
      const inserted = this.insert(
        table,
        [body].flat(),
        url.searchParams.get("on_conflict")?.split(",") ?? null,
        prefer
      );
      if (inserted instanceof Response) return inserted;
      result = inserted;
    } else if (method === "PATCH") {
      const changes = (await request.json()) as Row;
      result = rows.filter(isMatch);
      result.forEach((row) => Object.assign(row, changes));
    } else {
      result = rows.filter(isMatch);
      if (!this.remove(table, result)) {
        return Response.json(
          { code: "23503", message: "violates foreign key constraint" },
          { status: 409 }
        );
      }
    }

    const limit = Number(url.searchParams.get("limit") ?? Infinity);
    const offset = Number(url.searchParams.get("offset") ?? 0);
    const total = result.length;
    const page = structuredClone(result.slice(offset, offset + limit));
    this.embed(page, select);

    const wantsObject = request.headers
      .get("accept")
      ?.includes("vnd.pgrst.object");
    if (wantsObject && page.length !== 1) {
      return Response.json(
        { code: "PGRST116", details: `The result contains ${page.length} rows` },
        { status: 406 }
      );
    }
    return Response.json(wantsObject ? page[0] : page, {
      headers: { "content-range": `0-${page.length}/${total}` }
    });
  }

  /** Apaga as linhas e o que depende delas, ou nada se um pagamento as prender. */
  private remove(table: string, removed: Row[]) {
    const ids = new Set(removed.map((row) => row.id));
    const link = CHECKOUT_LINKS[table];
    if (
      link &&
      this.rows("stripe_checkouts").some((row) => ids.has(row[link]))
    ) {
      return false;
    }
    this.tables.set(
      table,
      this.rows(table).filter((row) => !removed.includes(row))
    );
    if (table === "businesses") {
      for (const [name, rows] of this.tables) {
        this.tables.set(
          name,
          rows.filter((row) => !ids.has(row.business_id))
        );
      }
    }
    return true;
  }

  /** Apagar a conta no Supabase Auth leva tudo o que é dela, ou falha inteira. */
  removeUser(userId: string) {
    const isMine = (row: Row) =>
      USER_COLUMNS.some((column) => row[column] === userId);
    for (const table of Object.keys(CHECKOUT_LINKS)) {
      if (!this.remove(table, this.rows(table).filter(isMine))) return false;
    }
    for (const [name, rows] of this.tables) {
      this.tables.set(
        name,
        rows.filter(
          (row) => !isMine(row) && !(name === "profiles" && row.id === userId)
        )
      );
    }
    return true;
  }

  /** Tudo ou nada, como um `insert` de várias linhas no Postgres. */
  private insert(
    table: string,
    incoming: Row[],
    onConflict: string[] | null,
    prefer: string
  ) {
    const next = structuredClone(this.rows(table));
    const touched: Row[] = [];

    for (const values of incoming) {
      // O trigger de produção conta antes de o Postgres ver os repetidos.
      if (
        table === "business_specialties" &&
        next.filter((row) => row.business_id === values.business_id).length >=
          MAX_SPECIALTIES
      ) {
        return Response.json(
          { code: "P0001", message: "no máximo quatro especialidades" },
          { status: 400 }
        );
      }
      const conflict = (UNIQUE[table] ?? [])
        .map((columns) => ({
          columns,
          row: next.find((row) =>
            columns.every(
              (column) =>
                values[column] != null && row[column] === values[column]
            )
          )
        }))
        .find(({ row }) => row);

      if (!conflict) {
        const row = {
          id: crypto.randomUUID(),
          created_at: new Date().toISOString(),
          ...values
        };
        next.push(row);
        touched.push(row);
      } else if (
        onConflict?.join() === conflict.columns.join() &&
        prefer.includes("resolution=merge-duplicates")
      ) {
        touched.push(Object.assign(conflict.row!, values));
      } else if (
        onConflict?.join() === conflict.columns.join() &&
        prefer.includes("resolution=ignore-duplicates")
      ) {
        continue;
      } else {
        return Response.json(
          { code: "23505", message: "duplicate key value" },
          { status: 409 }
        );
      }
    }

    this.tables.set(table, next);
    return touched;
  }

  /** Por exemplo, `business:businesses(name)` ou `categories!inner(name)`. */
  private parents(select: string) {
    return splitList(select).flatMap((part) => {
      const match = part.trim().match(/^(?:(\w+):)?(\w+)(?:!\w+)?\(/);
      if (!match) return [];
      const [, alias, table] = match;
      const key = table.replace(/ies$/, "y").replace(/(ss)es$|s$/, "$1");
      // As tabelas filhas, como `business_images`, não têm coluna própria.
      if (table.startsWith("business_")) return [];
      return [{ name: alias ?? table, table, column: `${key}_id` }];
    });
  }

  private embed(rows: Row[], select: string) {
    for (const { name, table, column } of this.parents(select)) {
      for (const row of rows) {
        row[name] =
          this.rows(table).find((item) => item.id === row[column]) ?? null;
      }
    }
  }
}
