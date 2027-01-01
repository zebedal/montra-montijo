/**
 * "Perto de mim" está aberto ao público. NEARBY_MAP_ENABLED a "false" esconde a
 * página, os botões e a entrada no sitemap.
 */
export function isNearbyMapEnabled(
  env: Record<string, string | undefined> = process.env
) {
  return env.NEARBY_MAP_ENABLED !== "false";
}
