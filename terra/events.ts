import { XMLParser } from "fast-xml-parser";
import { decode } from "he";

import { findEventEndDate } from "@/lib/events/event-end-date";
import type { TownEvent } from "@/lib/events/event-rows";
import { TERRA } from "@/lib/terra";

const EVENTS_RSS_URL = `${TERRA.council.url}/rss-eventos.rss`;

type RssEventItem = {
  title?: string;
  description?: string;
  pubDate?: string;
  category?: string | string[];
  link?: string;
  guid?: string | { "#text"?: string };
};

type RssFeed = {
  rss?: {
    channel?: {
      item?: RssEventItem | RssEventItem[];
    };
  };
};

function normalizeItems(
  items: RssEventItem | RssEventItem[] | undefined
): RssEventItem[] {
  if (!items) {
    return [];
  }

  return Array.isArray(items) ? items : [items];
}

function normalizeCategories(
  category: string | string[] | undefined
): string[] {
  if (!category) {
    return [];
  }

  return (Array.isArray(category) ? category : [category])
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeGuid(guid: RssEventItem["guid"]): string | null {
  if (!guid) {
    return null;
  }

  if (typeof guid === "string") {
    return guid.trim();
  }

  return guid["#text"]?.trim() ?? null;
}

function extractImageUrl(html: string): string | null {
  const matches = [...html.matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi)];

  /*
   * O RSS costuma incluir primeiro uma thumbnail e depois
   * a imagem horizontal principal. Escolhemos a última.
   */
  return matches.at(-1)?.[1] ?? null;
}

function htmlToPlainText(html: string): string {
  const textWithoutHtml = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
  return decode(textWithoutHtml).trim();
}

/**
 * Lê a agenda da Câmara. Cada terra tem aqui o leitor da sua: só tem de devolver
 * uma lista de `TownEvent`.
 */
export async function fetchTownEvents(): Promise<TownEvent[]> {
  const response = await fetch(EVENTS_RSS_URL, {
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(
      `Não foi possível obter o RSS de eventos: ${response.status}.`
    );
  }

  return parseTownEvents(await response.text());
}

export function parseTownEvents(xml: string): TownEvent[] {
  const parser = new XMLParser({
    ignoreAttributes: false,
    trimValues: true,
    // Sem isto, um título como "2026" chegava como número e falhava tudo.
    parseTagValue: false
  });

  const feed = parser.parse(xml) as RssFeed;

  const items = normalizeItems(feed.rss?.channel?.item);

  return items.flatMap((item) => {
    const title = item.title?.trim();
    const sourceUrl = item.link?.trim();
    const sourceGuid = normalizeGuid(item.guid) ?? sourceUrl;
    const descriptionHtml = item.description?.trim() ?? "";

    // O endereço é usado num link: só http(s), nunca "javascript:".
    if (
      !title ||
      !sourceUrl ||
      !/^https?:\/\//i.test(sourceUrl) ||
      !sourceGuid ||
      !item.pubDate
    ) {
      return [];
    }

    const parsedDate = new Date(item.pubDate);

    if (Number.isNaN(parsedDate.getTime())) {
      console.warn(
        "Evento ignorado devido a data inválida:",
        title,
        item.pubDate
      );

      return [];
    }

    const descriptionText = htmlToPlainText(descriptionHtml);
    const eventDate = parsedDate.toISOString();

    return [
      {
        title: decode(title),
        descriptionHtml,
        descriptionText,
        eventDate,
        eventEndDate: findEventEndDate(descriptionText, eventDate),
        categories: normalizeCategories(item.category).map((category) =>
          decode(category)
        ),
        imageUrl: extractImageUrl(descriptionHtml),
        sourceUrl,
        sourceGuid,
        sourceName: TERRA.council.name
      }
    ];
  });
}
