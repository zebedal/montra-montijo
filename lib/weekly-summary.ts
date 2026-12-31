import { addDaysToDate, getLisbonDate, getLisbonDayStart } from "./lisbon-date";

export type WeeklyPeriod = {
  /** Segunda-feira em que a semana começou, AAAA-MM-DD. */
  key: string;
  label: string;
  previousStart: Date;
  start: Date;
  end: Date;
};

const dayFormatter = new Intl.DateTimeFormat("pt-PT", {
  day: "numeric",
  month: "long",
  timeZone: "UTC"
});

/** Última semana completa, de segunda a domingo, em Lisboa. */
export function getPreviousWeek(referenceDate = new Date()): WeeklyPeriod {
  const today = getLisbonDate(referenceDate);
  const daysSinceMonday =
    (new Date(`${today}T12:00:00.000Z`).getUTCDay() + 6) % 7;
  const endDate = addDaysToDate(today, -daysSinceMonday);
  const startDate = addDaysToDate(endDate, -7);
  const formatDay = (date: string) =>
    dayFormatter.format(new Date(`${date}T12:00:00.000Z`));

  return {
    key: startDate,
    label: `${formatDay(startDate)} a ${formatDay(addDaysToDate(endDate, -1))}`,
    previousStart: getLisbonDayStart(addDaysToDate(startDate, -7)),
    start: getLisbonDayStart(startDate),
    end: getLisbonDayStart(endDate)
  };
}

type VisitEvent = {
  business_id: string;
  event_type: string;
  created_at: string;
};

/** Conta visitas e contactos desta semana e da anterior. */
export function summarizeVisits(events: VisitEvent[], period: WeeklyPeriod) {
  const viewsByBusiness = new Map<string, number>();
  let pageViews = 0;
  let previousPageViews = 0;
  let interactions = 0;

  for (const event of events) {
    const isPageView = event.event_type === "page_view";
    // Ver uma campanha não é uma ação do visitante.
    if (!isPageView && event.event_type === "campaign_view") continue;

    if (new Date(event.created_at) < period.start) {
      if (isPageView) previousPageViews += 1;
    } else if (isPageView) {
      pageViews += 1;
      viewsByBusiness.set(
        event.business_id,
        (viewsByBusiness.get(event.business_id) ?? 0) + 1
      );
    } else {
      interactions += 1;
    }
  }

  const topBusinesses = [...viewsByBusiness]
    .map(([businessId, views]) => ({ businessId, views }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 5);

  return { pageViews, previousPageViews, interactions, topBusinesses };
}
