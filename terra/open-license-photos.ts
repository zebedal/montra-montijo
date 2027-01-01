type MapillaryPhoto = {
  key: string;
  author: string;
  /** Mês em que a fotografia foi tirada. */
  takenIn: string;
};

type CommonsPhoto = {
  /** Nome do ficheiro no Wikimedia Commons, sem "File:". */
  file: string;
  author: string;
  takenIn: string;
  /** Só quando a fotografia não mostra a fachada. */
  alt?: string;
  /** Só quando as alterações não são as habituais (recorte e cor). */
  edits?: string;
};

/**
 * Fotografias do Mapillary, pelo `slug` do negócio. Os ficheiros estão em
 * `public/images/fotografias-abertas/`. As regras de uso estão em
 * `lib/open-license-photos.ts`.
 */
export const MAPILLARY_PHOTOS: Record<string, MapillaryPhoto> = {
  "a-nossa-adega-montijo": { key: "936282026111685", author: "danielagos12", takenIn: "maio de 2026" },
  "cantinho-dos-animais-francisco-serra-montijo": { key: "1548989226843947", author: "danielagos12", takenIn: "maio de 2026" },
  "colegio-das-descobertas-montijo": { key: "859813829919132", author: "danielagos12", takenIn: "maio de 2026" },
  "fatima-vieira-barreto-advogados-montijo": { key: "2181239625960341", author: "danielagos12", takenIn: "maio de 2026" },
  "grafiponte-montijo": { key: "969811345954280", author: "danielagos12", takenIn: "maio de 2026" },
  "montiperes-montijo": { key: "2011631886121101", author: "danielagos12", takenIn: "maio de 2026" },
  "novoimpacto-montijo": { key: "1301161668889779", author: "danielagos12", takenIn: "maio de 2026" },
  "relaxa-te-by-alina-khomenko-montijo": { key: "1042432235149358", author: "danielagos12", takenIn: "maio de 2026" },
  "tagus-clinic-montijo": { key: "1307622930942769", author: "danielagos12", takenIn: "maio de 2026" },
  "casa-dos-ossos-sarilhos-grandes": { key: "809418282192961", author: "danielagos12", takenIn: "agosto de 2026" },
  "clinica-sao-joao-alcochete": { key: "1017966945812150", author: "filohipo", takenIn: "janeiro de 2022" },
  "farmacia-cravidao-atalaia": { key: "690026936814220", author: "filohipo", takenIn: "abril de 2025" },
  "farmacia-martins-baltazar-sarilhos-grandes": { key: "1704077917809917", author: "danielagos12", takenIn: "agosto de 2026" },
  "farmacia-sao-pedro-montijo": { key: "114000171190266", author: "filohipo", takenIn: "janeiro de 2022" },
  "o-arrastao-alcochete": { key: "1087896021943196", author: "filohipo", takenIn: "janeiro de 2022" },
  "violeta-montijo": { key: "917039998027549", author: "danielagos12", takenIn: "maio de 2026" }
};

/** Fotografias do Wikimedia Commons, com as mesmas regras. */
export const COMMONS_PHOTOS: Record<string, CommonsPhoto> = {
  "casa-das-enguias-sarilhos-grandes": {
    file: "Enguias grelhadas, Casa das Enguias, Lançada, Montijo 01.jpg",
    author: "GualdimG",
    takenIn: "março de 2025",
    alt: "Enguias grelhadas servidas na Casa das Enguias"
  },
  "restaurante-clube-atletico-do-montijo": {
    file: "Clube Atlético do Montijo 01.jpg",
    author: "GualdimG",
    takenIn: "janeiro de 2022"
  },
  "scupa-montijo": {
    file: "Sociedade Cooperativa União Piscatória Aldegalense - S.C.U.P.A. 01.jpg",
    author: "GualdimG",
    takenIn: "janeiro de 2022",
    edits: "Recortada, com a cor corrigida e um rosto desfocado."
  }
};
