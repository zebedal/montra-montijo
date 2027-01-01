import { createSlug } from "@/lib/utils";

/** Um evento lido da agenda da Câmara, em `terra/events.ts`. */
export type TownEvent = {
  title: string;
  descriptionHtml: string;
  descriptionText: string;
  eventDate: string;
  /** Último dia do evento; igual a `eventDate` nos eventos de um só dia. */
  eventEndDate: string;
  categories: string[];
  imageUrl: string | null;
  sourceUrl: string;
  sourceGuid: string;
  sourceName: string;
};

const MAX_DESCRIPTION_LENGTH = 1000;

function getBaseSlug({ title, sourceGuid }: TownEvent) {
  // O último segmento do URL da Câmara já costuma ser único e legível.
  try {
    const segment = new URL(sourceGuid).pathname
      .split("/")
      .filter(Boolean)
      .at(-1);
    const slug = segment ? createSlug(segment) : "";
    if (slug) return slug;
  } catch {
    // O identificador não é um URL: usa-se o título.
  }

  return createSlug(title) || "evento";
}

/**
 * Prepara as linhas da tabela `events`. Garante um evento por `source_guid` e
 * um `slug` por evento: uma repetição faria falhar a importação inteira.
 */
export function buildEventRows({
  events,
  storedEvents,
  now = new Date().toISOString()
}: {
  events: TownEvent[];
  storedEvents: { source_guid: string; slug: string }[];
  now?: string;
}) {
  const storedSlugs = new Map(
    storedEvents.map((event) => [event.source_guid, event.slug])
  );
  const usedSlugs = new Set(storedEvents.map((event) => event.slug));
  const uniqueEvents = new Map(
    events.map((event) => [event.sourceGuid, event])
  );

  function getSlug(event: TownEvent) {
    const storedSlug = storedSlugs.get(event.sourceGuid);
    if (storedSlug) return storedSlug;

    const baseSlug = getBaseSlug(event);
    let slug = baseSlug;

    for (let suffix = 2; usedSlugs.has(slug); suffix += 1) {
      slug = `${baseSlug}-${suffix}`;
    }

    usedSlugs.add(slug);
    return slug;
  }

  return [...uniqueEvents.values()].map((event) => ({
    title: event.title,
    slug: getSlug(event),
    description_html: event.descriptionHtml,
    description_text:
      event.descriptionText.length > MAX_DESCRIPTION_LENGTH
        ? `${event.descriptionText.slice(0, MAX_DESCRIPTION_LENGTH).trimEnd()}...`
        : event.descriptionText,
    event_date: event.eventDate,
    event_end_date: event.eventEndDate,
    categories: event.categories,
    image_url: event.imageUrl,
    source_url: event.sourceUrl,
    source_guid: event.sourceGuid,
    source_name: event.sourceName,
    updated_at: now
  }));
}
