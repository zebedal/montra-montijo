/**
 * Fotografias de rua tiradas por outras pessoas e publicadas com licença
 * aberta. A licença obriga a mostrar sempre o autor, a licença e as alterações.
 *
 * Ficam no repositório, e não em `business_images`, para nunca passarem por
 * fotografias do dono nem irem parar às redes sociais. Só aparecem enquanto o
 * negócio não tiver imagens suas.
 */
const MAPILLARY_KEYS: Record<string, string> = {
  "a-nossa-adega-montijo": "936282026111685",
  "cantinho-dos-animais-francisco-serra-montijo": "1548989226843947",
  "colegio-das-descobertas-montijo": "859813829919132",
  "fatima-vieira-barreto-advogados-montijo": "2181239625960341",
  "grafiponte-montijo": "969811345954280",
  "montiperes-montijo": "2011631886121101",
  "novoimpacto-montijo": "1301161668889779",
  "relaxa-te-by-alina-khomenko-montijo": "1042432235149358",
  "tagus-clinic-montijo": "1307622930942769",
  "violeta-montijo": "917039998027549"
};

export const OPEN_LICENSE_PHOTO_SLUGS = Object.keys(MAPILLARY_KEYS);

export type OpenLicensePhoto = {
  src: string;
  sourceUrl: string;
  author: string;
  authorUrl: string;
  license: string;
  licenseUrl: string;
};

export function getOpenLicensePhoto(slug: string): OpenLicensePhoto | null {
  if (!Object.hasOwn(MAPILLARY_KEYS, slug)) return null;

  return {
    src: `/images/fotografias-abertas/${slug}.jpg`,
    sourceUrl: `https://www.mapillary.com/app/?pKey=${MAPILLARY_KEYS[slug]}&focus=photo`,
    author: "danielagos12",
    authorUrl: "https://www.mapillary.com/app/user/danielagos12",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/deed.pt"
  };
}
