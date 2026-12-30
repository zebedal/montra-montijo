export type ExternalUrlKind = "website" | "instagram" | "facebook";

const SOCIAL_NETWORKS = {
  instagram: { domains: ["instagram.com"], base: "https://www.instagram.com/" },
  facebook: {
    domains: ["facebook.com", "fb.com", "fb.me"],
    base: "https://www.facebook.com/"
  }
} as const;

function parseHttpUrl(value: string) {
  try {
    const url = new URL(value);
    const isHttp = url.protocol === "http:" || url.protocol === "https:";
    return isHttp && url.hostname.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Converte o que o dono escreveu num link completo. Aceita endereços sem
 * https:// e nomes de utilizador das redes sociais. Devolve null quando não é
 * possível construir um link seguro.
 */
export function getExternalUrl(
  value: string | null | undefined,
  kind: ExternalUrlKind = "website"
) {
  const text = value?.trim();
  if (!text) return null;
  if (/^https?:\/\//i.test(text)) return parseHttpUrl(text);
  if (/\s/.test(text) || /^[a-z][a-z0-9+-]*:/i.test(text)) return null;

  if (kind !== "website") {
    const network = SOCIAL_NETWORKS[kind];
    const host = text.split("/")[0].toLowerCase();
    const isNetworkUrl = network.domains.some(
      (domain) => host === domain || host.endsWith(`.${domain}`)
    );

    if (!isNetworkUrl) {
      const username = text.replace(/^@/, "").replace(/\/$/, "");
      return /^[\w.-]+$/.test(username) ? `${network.base}${username}` : null;
    }
  }

  return parseHttpUrl(`https://${text}`);
}
