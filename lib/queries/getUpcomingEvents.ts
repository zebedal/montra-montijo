import { addDaysToDate, getLisbonDate } from "@/lib/lisbon-date";
import { createClient } from "@/lib/supabase/server";
import type { Weekend } from "@/lib/weekend";

export type PublicEvent = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  eventDate: string;
  eventEndDate: string;
  categories: string[];
  imageUrl: string | null;
  sourceUrl: string;
  sourceName: string;
};

type EventRow = {
  id: string;
  title: string;
  slug: string;
  description_text: string | null;
  event_date: string;
  event_end_date: string;
  categories: string[] | null;
  image_url: string | null;
  source_url: string;
  source_name: string;
};

const EVENT_COLUMNS =
  "id, title, slug, description_text, event_date, event_end_date, categories, image_url, source_url, source_name";

function mapEvent(event: EventRow): PublicEvent {
  return {
    id: event.id,
    title: event.title,
    slug: event.slug,
    description: event.description_text,
    eventDate: event.event_date,
    eventEndDate: event.event_end_date,
    categories: event.categories ?? [],
    imageUrl: event.image_url,
    sourceUrl: event.source_url,
    sourceName: event.source_name
  };
}

type GetUpcomingEventsParams = {
  page?: number;
  pageSize?: number;
};

export type UpcomingEventsResult = {
  events: PublicEvent[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export async function getUpcomingEvents({
  page = 1,
  pageSize = 9
}: GetUpcomingEventsParams = {}): Promise<UpcomingEventsResult> {
  const supabase = await createClient();

  const safePage = Math.max(1, page);
  const safePageSize = Math.max(1, Math.min(pageSize, 50));

  const from = (safePage - 1) * safePageSize;
  const to = from + safePageSize - 1;

  /*
   * Recuamos 24 horas para não excluir eventos do próprio dia
   * que estejam guardados à meia-noite.
   */
  const queryStart = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const { data, count, error } = await supabase
    .from("events")
    .select(
      EVENT_COLUMNS,
      {
        count: "exact"
      }
    )
    .gte("event_end_date", queryStart)
    // Pelo fim, para as exposições longas não taparem os eventos mais próximos.
    .order("event_end_date", {
      ascending: true
    })
    // Desempata eventos do mesmo dia, para não se repetirem entre páginas.
    .order("id", { ascending: true })
    .range(from, to);

  if (error) {
    console.error("Erro ao obter eventos:", error);

    return {
      events: [],
      total: 0,
      page: safePage,
      pageSize: safePageSize,
      totalPages: 0
    };
  }

  const rows = (data ?? []) as EventRow[];
  const total = count ?? 0;

  return {
    events: rows.map(mapEvent),

    total,
    page: safePage,
    pageSize: safePageSize,
    totalPages: Math.ceil(total / safePageSize)
  };
}

export async function getWeekendEvents({
  start,
  end
}: Weekend): Promise<PublicEvent[]> {
  const supabase = await createClient();

  // Margem de um dia de cada lado, porque o dia em Lisboa pode diferir do UTC.
  const { data, error } = await supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .gte("event_end_date", addDaysToDate(start, -1))
    .lt("event_date", addDaysToDate(end, 2))
    .order("event_end_date", { ascending: true })
    .order("id", { ascending: true });

  if (error) {
    console.error("Erro ao obter eventos do fim de semana:", error);
    return [];
  }

  return ((data ?? []) as EventRow[]).map(mapEvent).filter((event) => {
    const firstDay = getLisbonDate(new Date(event.eventDate));
    const lastDay = getLisbonDate(new Date(event.eventEndDate));
    return firstDay <= end && lastDay >= start;
  });
}
