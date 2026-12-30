const PAGE_SIZE = 1000;

/** O Supabase devolve no máximo 1000 linhas por pedido, sem avisar do corte. */
export async function fetchAllRows<Row>(
  fetchPage: (
    from: number,
    to: number
  ) => PromiseLike<{ data: Row[] | null; error: unknown }>
): Promise<{ data: Row[]; error: unknown }> {
  const rows: Row[] = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + PAGE_SIZE - 1);
    if (error) return { data: rows, error };

    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE_SIZE) return { data: rows, error: null };
  }
}
