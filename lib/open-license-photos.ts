import { MAPILLARY_PHOTOS } from "@/terra/open-license-photos";

/**
 * Fotografias de rua tiradas por outras pessoas e publicadas com licença
 * aberta. A licença obriga a mostrar sempre o autor, a licença e as alterações.
 *
 * Ficam no repositório, e não em `business_images`, para nunca passarem por
 * fotografias do dono nem irem parar às redes sociais. Só aparecem enquanto o
 * negócio não tiver imagens suas.
 */
export const OPEN_LICENSE_PHOTO_SLUGS = Object.keys(MAPILLARY_PHOTOS);

export type OpenLicensePhoto = {
  src: string;
  sourceUrl: string;
  author: string;
  authorUrl: string;
  license: string;
  licenseUrl: string;
};

export function getOpenLicensePhoto(slug: string): OpenLicensePhoto | null {
  if (!Object.hasOwn(MAPILLARY_PHOTOS, slug)) return null;

  const { key, author } = MAPILLARY_PHOTOS[slug];

  return {
    src: `/images/fotografias-abertas/${slug}.jpg`,
    sourceUrl: `https://www.mapillary.com/app/?pKey=${key}&focus=photo`,
    author,
    authorUrl: `https://www.mapillary.com/app/user/${author}`,
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/deed.pt"
  };
}
