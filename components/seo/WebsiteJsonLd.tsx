import { serializeJsonLd } from "@/lib/json-ld";
import { TERRA } from "@/lib/terra";
type Props = {
  url: string;
};

export default function WebsiteJsonLd({ url }: Props) {
  const siteUrl = url.replace(/\/$/, "");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",

    "@id": `${siteUrl}/#website`,

    name: TERRA.siteName,

    url: siteUrl,

    description:
      `Diretório do comércio local ${TERRA.of} com negócios, serviços, profissionais, contactos, áreas de atuação, moradas e horários.`,

    inLanguage: "pt-PT",

    publisher: {
      "@id": `${siteUrl}/#organization`
    },

    potentialAction: {
      "@type": "SearchAction",

      target: {
        "@type": "EntryPoint",
        urlTemplate: `${siteUrl}/search?q={search_term_string}`
      },

      "query-input": "required name=search_term_string"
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
