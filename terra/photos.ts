import landscape from "@/public/images/zona-ribeirinha.jpg";
import street from "@/public/images/montijo-praca.webp";

/** As fotografias da terra usadas nas páginas, com a descrição de cada uma. */
export const PHOTOS = {
  /** Uma rua ou praça com comércio. */
  street: { image: street, alt: "Praça da República no Montijo" },
  /** Uma vista da terra. */
  landscape: {
    image: landscape,
    alt: "Vista aérea da zona ribeirinha do Montijo"
  }
};

/** Descreve `public/images/default-og-image.jpg`, a imagem das partilhas. */
export const SHARE_IMAGE_ALT = "Praça da República no Montijo";
