import type { Metadata } from "next";
import Link from "next/link";

import { ArrowRight, CalendarDays } from "lucide-react";

import EventCard from "@/components/events/EventCard";
import PageContainer from "@/components/PageContainer";
import BreadcrumbJsonLd from "@/components/seo/BreadcrumbJsonLd";
import CollectionPageJsonLd from "@/components/seo/CollectionPageJsonLd";
import { Button } from "@/components/ui/button";

import { getLisbonDate } from "@/lib/lisbon-date";
import {
  getUpcomingEvents,
  getWeekendEvents
} from "@/lib/queries/getUpcomingEvents";
import { getSiteUrl } from "@/lib/site-url";
import { formatWeekend, getWeekend } from "@/lib/weekend";
import { TERRA } from "@/lib/terra";

// As datas dependem do dia em que a página é aberta.
export const dynamic = "force-dynamic";

const title = `Eventos e festas este fim de semana ${TERRA.in}`;
const canonical = "/eventos/fim-de-semana";

export function generateMetadata(): Metadata {
  const dates = formatWeekend(getWeekend(getLisbonDate()));
  const description = `O que fazer ${TERRA.in} este fim de semana (${dates}): concertos, teatro, festas e atividades para toda a família.`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title: `${title} | ${TERRA.siteName}`,
      description,
      url: canonical,
      type: "website",
      locale: "pt_PT",
      siteName: TERRA.siteName,
      images: ["/images/default-og-image.jpg"]
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${TERRA.siteName}`,
      description,
      images: ["/images/default-og-image.jpg"]
    }
  };
}

export default async function WeekendEventsPage() {
  const weekend = getWeekend(getLisbonDate());
  const [weekendEvents, upcoming] = await Promise.all([
    getWeekendEvents(weekend),
    getUpcomingEvents({ pageSize: 12 })
  ]);

  const nextEvents = upcoming.events
    .filter((event) => getLisbonDate(new Date(event.eventDate)) > weekend.end)
    .slice(0, 6);
  const siteUrl = getSiteUrl();

  return (
    <main>
      <CollectionPageJsonLd
        name={title}
        description={`Eventos no concelho ${TERRA.of}, ${formatWeekend(weekend)}.`}
        url={`${siteUrl}${canonical}`}
        items={weekendEvents.map((event) => ({
          name: event.title,
          url: `${siteUrl}/eventos/${event.slug}`
        }))}
      />
      <BreadcrumbJsonLd
        items={[
          { name: "Início", url: siteUrl },
          { name: "Agenda", url: `${siteUrl}/eventos` },
          { name: "Este fim de semana", url: `${siteUrl}${canonical}` }
        ]}
      />

      <section className="border-b bg-muted/20">
        <PageContainer className="py-14 sm:py-18">
          <div className="max-w-3xl">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
              <CalendarDays className="h-7 w-7 text-primary" />
            </div>

            <p className="mt-6 text-sm font-semibold uppercase tracking-wider text-primary">
              {formatWeekend(weekend)}
            </p>

            <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
              Eventos este fim de semana {TERRA.in}
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              O que fazer no concelho de sexta a domingo. Confirme sempre os
              horários e os bilhetes na fonte oficial de cada evento.
            </p>
          </div>
        </PageContainer>
      </section>

      <PageContainer className="py-12 sm:py-16">
        {weekendEvents.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {weekendEvents.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed bg-muted/20 px-6 py-12 text-center">
            <h2 className="text-xl font-semibold">
              Ainda não há eventos na agenda para este fim de semana
            </h2>

            <p className="mt-2 text-sm text-muted-foreground">
              {nextEvents.length > 0
                ? `Veja abaixo o que vem a seguir ou descubra onde comer ${TERRA.in}.`
                : `Consulte novamente em breve ou descubra onde comer ${TERRA.in}.`}
            </p>

            <Button asChild variant="outline" className="mt-6">
              <Link href="/categorias/restaurantes">Ver restaurantes</Link>
            </Button>
          </div>
        )}

        {nextEvents.length > 0 && (
          <section className="mt-14">
            <h2 className="text-2xl font-semibold tracking-tight">
              A seguir na agenda
            </h2>

            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {nextEvents.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          </section>
        )}

        <Button asChild variant="outline" className="mt-12">
          <Link href="/eventos">
            Ver agenda completa
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </PageContainer>
    </main>
  );
}
