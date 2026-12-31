/**
 * "Perto de mim" está em teste: aparece em develop e no computador, mas não no
 * site público. NEARBY_MAP_ENABLED ("true" ou "false") força o resultado.
 */
export function isNearbyMapEnabled(
  env: {
    NEARBY_MAP_ENABLED?: string;
    VERCEL_ENV?: string;
    NODE_ENV?: string;
  } = process.env
) {
  if (env.NEARBY_MAP_ENABLED === "true") return true;
  if (env.NEARBY_MAP_ENABLED === "false") return false;

  return env.VERCEL_ENV
    ? env.VERCEL_ENV !== "production"
    : env.NODE_ENV !== "production";
}
