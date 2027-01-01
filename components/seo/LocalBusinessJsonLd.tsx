import { TERRA } from "@/lib/terra";
import { serializeJsonLd } from "@/lib/json-ld";
import { getExternalUrl } from "@/lib/external-url";
import { getSiteUrl } from "@/lib/site-url";
import type { BusinessServiceArea } from "@/lib/queries/getBusinessBySlug";

type Props = {
  business: {
    slug: string;
    name: string;
    description: string | null;
    phone: string | null;
    email: string | null;
    website: string | null;
    facebook: string | null;
    instagram: string | null;

    street: string | null;
    number: string | null;
    postal_code: string | null;
    city: string | null;

    latitude: number | null;
    longitude: number | null;

    logo_url: string | null;
    is_24_hours: boolean;

    category: {
      name: string;
      slug: string;
      schema_org_type: string | null;
    } | null;
  };

  hours: {
    day: string;
    open_time: string | null;
    close_time: string | null;
    is_closed: boolean;
    period_order?: number;
  }[];
  serviceAreas: BusinessServiceArea[];
};

const schemaDays: Record<string, string> = {
  monday: "Monday",
  tuesday: "Tuesday",
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
  saturday: "Saturday",
  sunday: "Sunday",

  segunda: "Monday",
  terca: "Tuesday",
  terça: "Tuesday",
  quarta: "Wednesday",
  quinta: "Thursday",
  sexta: "Friday",
  sabado: "Saturday",
  sábado: "Saturday",
  domingo: "Sunday"
};

function getSchemaDay(day: string) {
  const normalizedDay = day.trim().toLowerCase();

  return schemaDays[normalizedDay] ?? day;
}

export default function LocalBusinessJsonLd({
  business,
  hours,
  serviceAreas
}: Props) {
  const baseUrl = getSiteUrl();

  const businessPageUrl = `${baseUrl}/negocio/${business.slug}`;

  const openingHours = business.is_24_hours
    ? [
        {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
            "Sunday"
          ].map((day) => `https://schema.org/${day}`),
          opens: "00:00",
          closes: "23:59"
        }
      ]
    : hours
        .filter(
          (hour) =>
            !hour.is_closed && Boolean(hour.open_time) && Boolean(hour.close_time)
        )
        .map((hour) => ({
          "@type": "OpeningHoursSpecification",
          dayOfWeek: `https://schema.org/${getSchemaDay(hour.day)}`,
          opens: hour.open_time,
          closes: hour.close_time
        }));

  const sameAs = [
    getExternalUrl(business.facebook, "facebook"),
    getExternalUrl(business.instagram, "instagram")
  ].filter(
    (url): url is string => Boolean(url)
  );

  const website = getExternalUrl(business.website);

  const streetAddress = [business.street, business.number]
    .filter(Boolean)
    .join(" ");

  const schemaType = business.category?.schema_org_type ?? "LocalBusiness";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": schemaType,

    name: business.name,
    description: business.description || undefined,

    url: businessPageUrl,
    mainEntityOfPage: businessPageUrl,

    image: business.logo_url || undefined,
    logo: business.logo_url || undefined,

    telephone: business.phone || undefined,
    email: business.email || undefined,

    sameAs: sameAs.length > 0 ? sameAs : undefined,

    address:
      streetAddress || business.postal_code || business.city
        ? {
            "@type": "PostalAddress",
            streetAddress: streetAddress || undefined,
            postalCode: business.postal_code || undefined,
            addressLocality: business.city || undefined,
            addressRegion: TERRA.district,
            addressCountry: "PT"
          }
        : undefined,

    geo:
      business.latitude !== null && business.longitude !== null
        ? {
            "@type": "GeoCoordinates",
            latitude: business.latitude,
            longitude: business.longitude
          }
        : undefined,

    openingHoursSpecification:
      openingHours.length > 0 ? openingHours : undefined,

    areaServed:
      serviceAreas.length > 0
        ? serviceAreas.map((area) => ({
            "@type": "AdministrativeArea",
            name: area.name
          }))
        : undefined,

    knowsAbout: business.category?.name || undefined,

    potentialAction: website
      ? {
          "@type": "ViewAction",
          target: website
        }
      : undefined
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
