type SiteTemplate = { siteUrl: string; content: string };

/**
 * O Supabase tem um só modelo por email, mesmo quando serve vários sites. Junta
 * os de cada um e escolhe pelo endereço de retorno, que vai em todos os pedidos.
 * Sem retorno reconhecido, usa o primeiro. Serve para o corpo e para o assunto.
 */
export function joinAuthTemplates(sites: SiteTemplate[]) {
  const [fallback, ...others] = sites.map(({ siteUrl, content }) => ({
    // Com a barra no fim, para não aceitar "https://site.pt.outro.com".
    origin: `${new URL(siteUrl).origin}/`,
    content: content.trim()
  }));

  if (!fallback) throw new Error("Falta indicar pelo menos um modelo.");
  if (new Set([fallback, ...others].map(({ origin }) => origin)).size !== sites.length) {
    throw new Error("Há dois modelos para o mesmo endereço.");
  }
  if (others.length === 0) return fallback.content;

  const conditions = others.map(
    ({ origin, content }, index) =>
      `{{ ${index === 0 ? "if" : "else if"} eq (printf "%.${origin.length}s" .RedirectTo) "${origin}" }}${content}`
  );

  return `${conditions.join("")}{{ else }}${fallback.content}{{ end }}`;
}
