import { TERRA } from "@/lib/terra";

const DEFAULT_SITE_URL = TERRA.siteUrl;
const DEFAULT_HOST = new URL(DEFAULT_SITE_URL).hostname;

export function getSiteUrl() {
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");

  if (!configuredUrl) {
    return DEFAULT_SITE_URL;
  }

  try {
    const url = new URL(configuredUrl);

    if (
      process.env.NODE_ENV === "production" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1")
    ) {
      return DEFAULT_SITE_URL;
    }

    if (`www.${url.hostname}` === DEFAULT_HOST) {
      url.hostname = DEFAULT_HOST;
    }

    return url.toString().replace(/\/$/, "");
  } catch {
    return DEFAULT_SITE_URL;
  }
}

/** O endereço como se escreve num texto, sem «https://». */
export function getSiteHost() {
  return new URL(getSiteUrl()).host;
}
