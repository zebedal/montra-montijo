type Row = Record<string, unknown>;
type Failure = { method: string; table: string };

/** As regras de unicidade de que o código depende, iguais às de produção. */
const UNIQUE: Record<string, string[][]> = {
  businesses: [["id"], ["slug"]],
  business_faqs: [["business_id", "position"]],
  business_services: [["business_id", "position"]],
  business_hours: [["business_id", "day", "period_order"]],
  business_specialties: [["business_id", "specialty_id"]],
  business_service_areas: [["business_id", "area_slug"]],
  transactional_email_deliveries: [["business_id", "email_type"]]
};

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

  reset() {
    this.tables.clear();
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
    const isMatch = (row: Row) =>
      filters.every(([key, value]) => {
        // Por exemplo, `category.slug`, com a tabela indicada no `select`.
        const [relation, column] = key.split(".");
        if (column) {
          const copy = { ...row };
          this.embed([copy], url.searchParams.get("select") ?? "");
          return matchesCondition(
            (copy[relation] as Row | null) ?? {},
            `${column}.${value}`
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
      this.tables.set(
        table,
        rows.filter((row) => !isMatch(row))
      );
    }

    const limit = Number(url.searchParams.get("limit") ?? Infinity);
    const offset = Number(url.searchParams.get("offset") ?? 0);
    const total = result.length;
    const page = structuredClone(result.slice(offset, offset + limit));
    this.embed(page, url.searchParams.get("select") ?? "");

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
        const row = { id: crypto.randomUUID(), ...values };
        next.push(row);
        touched.push(row);
      } else if (
        onConflict?.join() === conflict.columns.join() &&
        prefer.includes("resolution=merge-duplicates")
      ) {
        touched.push(Object.assign(conflict.row!, values));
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

  /** Por exemplo, `business:businesses(name)` ou `categories(name)`. */
  private embed(rows: Row[], select: string) {
    for (const part of splitList(select)) {
      const match = part.match(/^(?:(\w+):)?(\w+)(?:!inner)?\(/);
      if (!match) continue;
      const [, alias, table] = match;
      const key = table.replace(/ies$/, "y").replace(/(ss)es$|s$/, "$1");
      for (const row of rows) {
        row[alias ?? table] =
          this.rows(table).find((item) => item.id === row[`${key}_id`]) ?? null;
      }
    }
  }
}
