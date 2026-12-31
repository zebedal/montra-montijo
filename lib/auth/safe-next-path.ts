const INTERNAL_ORIGIN = "https://interno.invalid";

/**
 * Só aceita caminhos do próprio site. O browser trata "/\exemplo.com" como
 * "//exemplo.com", por isso não basta ver como o texto começa: confirma-se que
 * o endereço final continua no site.
 */
export function getSafeNextPath(
  next: string | null | undefined,
  fallback: string
) {
  if (!next?.startsWith("/")) return fallback;

  try {
    const url = new URL(next, INTERNAL_ORIGIN);
    if (url.origin !== INTERNAL_ORIGIN) return fallback;

    const path = `${url.pathname}${url.search}${url.hash}`;
    // "/.//exemplo.com" só se torna "//exemplo.com" depois de normalizado.
    return path.startsWith("//") ? fallback : path;
  } catch {
    return fallback;
  }
}
