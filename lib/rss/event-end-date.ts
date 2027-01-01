import { getLisbonDate, getLisbonDayStart } from "@/lib/lisbon-date";

const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro"
];
const MONTH = `(?:de\\s+)?(${MONTHS.map((name) => `${name}|${name.slice(0, 3)}`).join("|")})(?!\\p{L})\\.?`;
const YEAR = "(?:\\s+(?:de\\s+)?(\\d{4}))?";
const PERIOD = new RegExp(
  `(?<![\\d:.,/€])(\\d{1,2})(?:\\s+${MONTH}${YEAR})?\\s*(a|até|e|-|–)\\s*(\\d{1,2})\\s+${MONTH}${YEAR}`,
  "giu"
);
const MAX_DAYS = 366;
const DAY_MS = 24 * 60 * 60 * 1000;

const getMonth = (name: string) =>
  MONTHS.findIndex((month) => month.startsWith(name.toLowerCase())) + 1;

/**
 * A agenda da Câmara só traz o primeiro dia. O último vem escrito no texto, como
 * "4 de dezembro a 28 de fevereiro" ou "05 e 06 fev.". Só conta um período que
 * comece no dia do evento; na dúvida, o evento fica com um só dia.
 */
export function findEventEndDate(text: string, eventDate: string): string {
  const start = getLisbonDate(new Date(eventDate));
  const [startYear, startMonth, startDay] = start.split("-").map(Number);

  for (const match of text.matchAll(PERIOD)) {
    const [, firstDay, firstMonth, firstYear, link, lastDay, lastMonth, lastYear] =
      match;
    const month = getMonth(lastMonth);

    if (
      Number(firstDay) !== startDay ||
      (firstMonth ? getMonth(firstMonth) : month) !== startMonth ||
      (firstYear && Number(firstYear) !== startYear)
    ) {
      continue;
    }

    const year = lastYear
      ? Number(lastYear)
      : startYear + (month < startMonth ? 1 : 0);
    const end = new Date(Date.UTC(year, month - 1, Number(lastDay)));
    const days = (end.getTime() - Date.parse(start)) / DAY_MS;

    if (end.getUTCDate() !== Number(lastDay) || days < 1 || days > MAX_DAYS) {
      continue;
    }
    // "5 e 12 de fevereiro" são dois dias soltos, não uma semana seguida.
    if (link.toLowerCase() === "e" && days > 1) continue;

    return getLisbonDayStart(end.toISOString().slice(0, 10)).toISOString();
  }

  return eventDate;
}
