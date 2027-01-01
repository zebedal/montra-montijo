import { COMMONS_PHOTOS, MAPILLARY_PHOTOS } from "@/terra/open-license-photos";

/**
 * Fotografias de rua tiradas por outras pessoas e publicadas com licença
 * aberta. A licença obriga a mostrar sempre o autor, a licença e as alterações.
 *
 * Ficam no repositório, e não em `business_images`, para nunca passarem por
 * fotografias do dono nem irem parar às redes sociais. Só aparecem enquanto o
 * negócio não tiver imagens suas.
 */
export const OPEN_LICENSE_PHOTO_SLUGS = [
  ...Object.keys(MAPILLARY_PHOTOS),
  ...Object.keys(COMMONS_PHOTOS)
];

export type OpenLicensePhoto = {
  src: string;
  /** Sem valor quando a fotografia mostra a fachada. */
  alt?: string;
  sourceName: string;
  sourceUrl: string;
  author: string;
  authorUrl: string;
  license: string;
  licenseUrl: string;
  takenIn: string;
  edits: string;
};

const DEFAULT_EDITS = "Recortada e com a cor corrigida.";

const LICENSE = {
  license: "CC BY-SA 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/deed.pt"
};

export function getOpenLicensePhoto(slug: string): OpenLicensePhoto | null {
  const src = `/images/fotografias-abertas/${slug}.jpg`;

  if (Object.hasOwn(MAPILLARY_PHOTOS, slug)) {
    const { key, author, takenIn } = MAPILLARY_PHOTOS[slug];

    return {
      src,
      sourceName: "Mapillary",
      sourceUrl: `https://www.mapillary.com/app/?pKey=${key}&focus=photo`,
      author,
      authorUrl: `https://www.mapillary.com/app/user/${author}`,
      takenIn,
      edits: DEFAULT_EDITS,
      ...LICENSE
    };
  }

  if (Object.hasOwn(COMMONS_PHOTOS, slug)) {
    const { file, author, takenIn, alt, edits } = COMMONS_PHOTOS[slug];
    const page = encodeURIComponent(file.replaceAll(" ", "_"));

    return {
      src,
      alt,
      sourceName: "Wikimedia Commons",
      sourceUrl: `https://commons.wikimedia.org/wiki/File:${page}`,
      author,
      authorUrl: `https://commons.wikimedia.org/wiki/User:${author}`,
      takenIn,
      edits: edits ?? DEFAULT_EDITS,
      ...LICENSE
    };
  }

  return null;
}
