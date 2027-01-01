import type { MetadataRoute } from "next";
import { OF_COVERED_AREA } from "@/lib/neighbours";
import { TERRA } from "@/lib/terra";
import { THEME } from "@/terra/theme";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: TERRA.siteName,
    short_name: "Montra",

    description:
      `Descubra empresas, serviços e comércio local ${OF_COVERED_AREA}.`,

    start_url: "/",

    display: "standalone",

    background_color: "#ffffff",

    theme_color: THEME.browser,

    lang: "pt-PT",

    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any"
      }
    ]
  };
}
