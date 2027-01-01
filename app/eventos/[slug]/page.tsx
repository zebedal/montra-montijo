import { serializeJsonLd } from "@/lib/json-ld";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Info,
  MapPin
} from "lucide-react";

import PageContainer from "@/components/PageContainer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { getEventPeriod } from "@/lib/events/event-period";
import { getEventBySlug } from "@/lib/queries/getEventBySlug";
import ShareButton from "@/components/business/ShareButton";
import { getSiteUrl } from "@/lib/site-url";
import { getLocalTitle } from "@/lib/local-title";
import { TERRA } from "@/lib/terra";
import { SHARE_IMAGE_ALT } from "@/terra/photos";

type Props = {
  params: Promise<{
    slug: string;
  }>;
};

const siteUrl = getSiteUrl();

function formatEventDate(date: string): string {
  return new Intl.DateTimeFormat("pt-PT", {
    timeZone: "Europe/Lisbon",
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric"
  }).format(new Date(date));
}

function getEventDateKey(date: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Lisbon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(date));

  const year = parts.find((part) => part.type === "year")?.value;

  const month = parts.find((part) => part.type === "month")?.value;

  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function getRelevantCategories(categories: string[]): string[] {
  return categories
    .filter(
      (category) =>
        category !== "Evento" &&
        !category.startsWith("AR|") &&
        !category.toLowerCase().includes("listagem")
    )
    .slice(0, 4);
}

function createMetadataDescription(
  description: string | null,
  title: string
): string {
  const fallback = `Consulte os detalhes de ${title}, um evento no concelho ${TERRA.of}.`;

  if (!description) {
    return fallback;
  }

  if (description.length <= 155) {
    return description;
  }

  return `${description.slice(0, 152).trimEnd()}...`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;

  const event = await getEventBySlug(slug);

  if (!event) {
    return {
      title: "Evento não encontrado",
      robots: {
        index: false,
        follow: false
      }
    };
  }

  const description = createMetadataDescription(event.description, event.title);

  const canonicalUrl = `${siteUrl}/eventos/${event.slug}`;

  return {
    title: getLocalTitle(event.title),
    description,

    alternates: {
      canonical: canonicalUrl
    },

    openGraph: {
      title: `${event.title} | ${TERRA.siteName}`,
      description,
      url: canonicalUrl,
      type: "website",
      locale: "pt_PT",
      siteName: TERRA.siteName,

      images: event.imageUrl
        ? [
            {
              url: event.imageUrl,
              alt: event.title
            }
          ]
        : [
            {
              url: `${siteUrl}/images/default-og-image.jpg`,
              width: 1200,
              height: 630,
              alt: SHARE_IMAGE_ALT
            }
          ]
    },

    twitter: {
      card: "summary_large_image",
      title: event.title,
      description,
      images: event.imageUrl
        ? [event.imageUrl]
        : [`${siteUrl}/images/default-og-image.jpg`]
    },

    robots: {
      index: true,
      follow: true
    }
  };
}

export default async function EventDetailsPage({ params }: Props) {
  const { slug } = await params;

  const event = await getEventBySlug(slug);

  if (!event) {
    notFound();
  }

  const categories = getRelevantCategories(event.categories);

  const eventUrl = `${siteUrl}/eventos/${event.slug}`;

  /*
   * O RSS apresenta muitas datas à meia-noite sem hora real.
   * Para não indicar incorretamente que o evento começa às 00h00,
   * enviamos apenas YYYY-MM-DD no JSON-LD.
   */
  const eventDate = getEventDateKey(event.eventDate);
  const eventEndDate = getEventDateKey(event.eventEndDate);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    description:
      event.description ?? `Evento no concelho ${TERRA.of}: ${event.title}.`,
    startDate: eventDate,
    endDate: eventEndDate,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    url: eventUrl,

    image: event.imageUrl ? [event.imageUrl] : undefined,

    location: {
      "@type": "Place",
      name: `Concelho ${TERRA.of}`,
      address: {
        "@type": "PostalAddress",
        addressLocality: TERRA.name,
        addressRegion: TERRA.district,
        addressCountry: "PT"
      }
    },

    organizer: {
      "@type": "Organization",
      name: event.sourceName,
      url: TERRA.council.url
    },

    sameAs: event.sourceUrl
  };

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(jsonLd)
        }}
      />

      <section className="border-b bg-muted/20">
        <PageContainer className="py-6">
          <Button asChild variant="ghost">
            <Link href="/eventos">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Voltar à agenda
            </Link>
          </Button>
        </PageContainer>
      </section>

      <PageContainer className="py-10 sm:py-14">
        <article className="mx-auto max-w-5xl">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
            <div className="min-w-0">
              {categories.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {categories.map((category) => (
                    <Badge
                      key={category}
                      variant="secondary"
                      className="font-normal"
                    >
                      {category}
                    </Badge>
                  ))}
                </div>
              )}

              <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                {event.title}
              </h1>

              <div className="mt-6 flex flex-col gap-3 text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-6">
                <div className="flex items-center gap-2">
                  <CalendarDays className="h-5 w-5 shrink-0 text-primary" />

                  <time dateTime={eventDate}>
                    {getEventPeriod(event.eventDate, event.eventEndDate) ??
                      formatEventDate(event.eventDate)}
                  </time>
                </div>

                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 shrink-0 text-primary" />

                  <span>Concelho {TERRA.of}</span>
                </div>
                <ShareButton
                  title={event.title}
                  text={`Descubra o evento ${event.title} na ${TERRA.siteName}.`}
                  url={eventUrl}
                  entityLabel="evento"
                  iconOnly
                />
              </div>
            </div>

            <aside className="lg:row-span-2">
              <div className="rounded-2xl border bg-card p-5 shadow-sm lg:sticky lg:top-24">
                <p className="text-sm font-semibold">Informação oficial</p>

                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Consulte a página original para confirmar horários,
                  localização, bilhetes e eventuais alterações.
                </p>

                <Button asChild className="mt-5 w-full">
                  <Link
                    href={event.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Consultar fonte oficial
                    <ArrowUpRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>

                <p className="mt-4 text-center text-xs text-muted-foreground">
                  Fonte: {event.sourceName}
                </p>
              </div>
            </aside>

            <div className="min-w-0">
              <div className="relative aspect-video overflow-hidden rounded-2xl border bg-muted shadow-sm">
                {event.imageUrl ? (
                  <Image
                    src={event.imageUrl}
                    alt={event.title}
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 800px"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
                    <CalendarDays className="h-14 w-14 opacity-30" />

                    <p className="mt-3 text-sm">Imagem não disponível</p>
                  </div>
                )}
              </div>

              {event.description && (
                <section className="mt-10">
                  <h2 className="text-2xl font-semibold tracking-tight">
                    Sobre o evento
                  </h2>

                  <p className="mt-5 whitespace-pre-line text-base leading-8 text-muted-foreground">
                    {event.description}
                  </p>
                </section>
              )}

              <div className="mt-10 rounded-2xl border bg-muted/20 p-5">
                <div className="flex items-start gap-3">
                  <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />

                  <p className="text-sm leading-6 text-muted-foreground">
                    A {TERRA.siteName} agrega esta informação a partir da agenda
                    pública da {TERRA.council.name}. A organização,
                    horários e condições do evento são da responsabilidade da
                    respetiva entidade promotora.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </article>
      </PageContainer>
    </main>
  );
}
