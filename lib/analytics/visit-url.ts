const PRIVATE_PATHS = ["/admin", "/area-cliente", "/meus-negocios"];

// Só estes parâmetros chegam às estatísticas. Os restantes podem conter tokens,
// sessões de pagamento ou texto escrito por quem visita o site.
const ALLOWED_PARAMS = [
  "ref",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term"
];

/** Devolve o endereço sem dados sensíveis, ou `null` se não deve ser contado. */
export function getTrackableVisitUrl(rawUrl: string): string | null {
  let url: URL;

  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }

  const isPrivate = PRIVATE_PATHS.some(
    (path) => url.pathname === path || url.pathname.startsWith(`${path}/`)
  );

  if (isPrivate) return null;

  const params = new URLSearchParams();

  for (const name of ALLOWED_PARAMS) {
    const value = url.searchParams.get(name);
    if (value) params.set(name, value);
  }

  url.search = params.toString();
  url.hash = "";

  return url.toString();
}
