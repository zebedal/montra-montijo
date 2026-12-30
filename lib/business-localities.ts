export const BUSINESS_LOCALITIES = [
  "Montijo",
  "Sarilhos Grandes",
  "Atalaia e Alto Estanqueiro-Jardia",
  "Canha",
  "Pegões"
] as const;

export type BusinessLocality = (typeof BUSINESS_LOCALITIES)[number];

export function isBusinessLocality(value: string): value is BusinessLocality {
  return BUSINESS_LOCALITIES.some((locality) => locality === value);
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

  return value && isBusinessLocality(value) ? value : "Montijo";
}
