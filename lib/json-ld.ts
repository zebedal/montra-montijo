/**
 * Prepara dados para um <script type="application/ld+json">. Os textos vêm dos
 * negócios: sem isto, um "</script>" numa descrição executava código na página.
 */
export function serializeJsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
