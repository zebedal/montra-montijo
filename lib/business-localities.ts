import { NEIGHBOURS } from "@/lib/neighbours";
import { TERRA } from "@/lib/terra";

/** As do concelho primeiro, e depois as dos concelhos vizinhos. */
export const BUSINESS_LOCALITIES: readonly string[] = [
  ...TERRA.localities,
  ...NEIGHBOURS.flatMap(({ localities }) => localities)
];

/** Para escolher a freguesia com o nome do concelho por cima. */
export const LOCALITY_GROUPS = [
  { name: TERRA.name, localities: TERRA.localities as readonly string[] },
  ...NEIGHBOURS.map(({ name, localities }) => ({ name, localities }))
];

export type BusinessLocality = (typeof BUSINESS_LOCALITIES)[number];

export function isBusinessLocality(value: string): boolean {
  return BUSINESS_LOCALITIES.includes(value);
}

/** Nomes antigos ainda guardados em alguns negócios. */
const LOCALITY_ALIASES: Record<string, BusinessLocality> = {
  Atalaia: "Atalaia e Alto Estanqueiro-Jardia",
  "Alto Estanqueiro-Jardia": "Atalaia e Alto Estanqueiro-Jardia"
};

export function getBusinessLocality(
  value: string | null | undefined
): BusinessLocality {
  const alias = value ? LOCALITY_ALIASES[value.trim()] : undefined;
  if (alias) return alias;

  return value && isBusinessLocality(value) ? value : BUSINESS_LOCALITIES[0];
}
