/** Limites folgados para quem usa o site normalmente, contra envios em massa. */
export const MAX_BUSINESSES_PER_DAY = 5;
export const MAX_QUOTE_REQUESTS_PER_HOUR = 10;
export const MAX_QUOTE_CONFIRMATIONS_PER_DAY = 5;

const MAX_DRAFT_CHARACTERS = 100_000;
const MAX_DRAFT_IMAGES = 8;

export function hoursAgo(hours: number, now = Date.now()) {
  return new Date(now - hours * 60 * 60 * 1000).toISOString();
}

/** O rascunho é gravado pelo browser: pode trazer mais do que o formulário deixa. */
export function isDraftTooLarge(data: unknown) {
  const images = (data as { imageUrls?: unknown } | null)?.imageUrls;

  return (
    JSON.stringify(data ?? null).length > MAX_DRAFT_CHARACTERS ||
    (Array.isArray(images) && images.length > MAX_DRAFT_IMAGES)
  );
}
