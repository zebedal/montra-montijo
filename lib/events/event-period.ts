import { getLisbonDate } from "@/lib/lisbon-date";

/** Exemplo: "29/11/2026 a 09/01/2027". Null se o evento for de um só dia. */
export function getEventPeriod(start: string, end: string): string | null {
  const [first, last] = [start, end].map((date) =>
    getLisbonDate(new Date(date)).split("-").reverse().join("/")
  );

  return first === last ? null : `${first} a ${last}`;
}
