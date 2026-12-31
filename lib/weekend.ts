import { addDaysToDate } from "./lisbon-date";

export type Weekend = {
  /** Primeiro dia a mostrar: sexta-feira ou, se já começou, o próprio dia. */
  start: string;
  /** Domingo. */
  end: string;
};

/** Fim de semana (sexta a domingo) em curso ou, à semana, o seguinte. */
export function getWeekend(today: string): Weekend {
  const weekday = new Date(`${today}T12:00:00.000Z`).getUTCDay();
  const daysUntilSunday = (7 - weekday) % 7;
  const end = addDaysToDate(today, daysUntilSunday);
  const friday = addDaysToDate(end, -2);

  return { start: today > friday ? today : friday, end };
}

/** Exemplo: "1 a 3 de janeiro" ou "30 de janeiro a 1 de fevereiro". */
export function formatWeekend({ start, end }: Weekend): string {
  const format = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", ...options }).format(
      new Date(`${date}T12:00:00.000Z`)
    );
  const full = (date: string) => format(date, { day: "numeric", month: "long" });

  if (start === end) return full(end);

  return start.slice(0, 7) === end.slice(0, 7)
    ? `${format(start, { day: "numeric" })} a ${full(end)}`
    : `${full(start)} a ${full(end)}`;
}
