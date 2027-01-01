import { serializeJsonLd } from "@/lib/json-ld";
import { OF_COVERED_AREA } from "@/lib/neighbours";
import { TERRA } from "@/lib/terra";
type Props = {
  url: string;
};

export default function OrganizationJsonLd({ url }: Props) {
  const siteUrl = url.replace(/\/$/, "");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",

    "@id": `${siteUrl}/#organization`,

    name: TERRA.siteName,

    url: siteUrl,

    logo: {
      "@type": "ImageObject",
      url: `${siteUrl}/icon.svg`
    },

    description:
      `Plataforma dedicada à divulgação de empresas, serviços e comércio local ${OF_COVERED_AREA}.`,

    areaServed: {
      "@type": "AdministrativeArea",
      name: TERRA.name
    },

    address: {
      "@type": "PostalAddress",
      addressLocality: TERRA.name,
      addressRegion: TERRA.district,
      addressCountry: "PT"
    }
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: serializeJsonLd(jsonLd)
      }}
    />
  );
}
