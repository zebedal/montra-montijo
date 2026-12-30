const lisbonDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Lisbon",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

/** Dia (AAAA-MM-DD) em Lisboa, que no verão difere do dia em UTC à meia-noite. */
export function getLisbonDate(date: Date = new Date()) {
  return lisbonDateFormatter.format(date);
}

/** Soma dias a uma data AAAA-MM-DD, sem depender do fuso horário. */
export function addDaysToDate(date: string, days: number) {
  const result = new Date(`${date}T12:00:00.000Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}
