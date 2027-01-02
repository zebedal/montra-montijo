import { cache } from "react";

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, MapPin } from "lucide-react";

import BusinessHomeCard from "@/components/business/BusinessHomeCard";
import PageContainer from "@/components/PageContainer";
import BreadcrumbJsonLd from "@/components/seo/BreadcrumbJsonLd";
import CollectionPageJsonLd from "@/components/seo/CollectionPageJsonLd";
import { Button } from "@/components/ui/button";
import { getBusinessesHref } from "@/lib/locality-filter";
import { getNeighbour } from "@/lib/neighbours";
import { getNeighbourBusinesses } from "@/lib/queries/getNeighbourBusinesses";
import { getSiteUrl } from "@/lib/site-url";
import { TERRA } from "@/lib/terra";

type Props = {
  params: Promise<{ slug: string }>;
};

const getPageData = cache(async (slug: string) => {
  const neighbour = getNeighbour(slug);
  return neighbour
    ? { neighbour, ...(await getNeighbourBusinesses(neighbour)) }
    : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPageData(slug);

  if (!data) {
    return {
      title: "Página não encontrada",
      robots: { index: false, follow: false }
    };
  }

  const { neighbour, located } = data;
  const title = `Comércio local e serviços ${neighbour.in}`;
  const description = `Encontre lojas, restaurantes e serviços ${neighbour.in}. Veja contactos, moradas e horários na ${TERRA.siteName}.`;
  const url = `/concelhos/${neighbour.slug}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      locale: "pt_PT",
      siteName: TERRA.siteName,
      images: ["/images/default-og-image.jpg"]
    },
    // Só entra no Google quando tiver o primeiro negócio com morada de lá.
    robots: { index: located.length > 0, follow: true }
  };
}

export default async function NeighbourPage({ params }: Props) {
  const { slug } = await params;
  const data = await getPageData(slug);

  if (!data) notFound();

  const { neighbour, located, locatedTotal, serving } = data;
  const siteUrl = getSiteUrl();
  const url = `${siteUrl}/concelhos/${neighbour.slug}`;

  return (
    <main className="min-h-[70vh] bg-brand-cream">
      <CollectionPageJsonLd
        name={`Comércio local e serviços ${neighbour.in}`}
        description={`Negócios e serviços ${neighbour.in}.`}
        url={url}
        items={[...located, ...serving].map((business) => ({
          name: business.name,
          url: `${siteUrl}/negocio/${business.slug}`
        }))}
      />
      <BreadcrumbJsonLd
        items={[
          { name: "Início", url: siteUrl },
          { name: "Negócios", url: `${siteUrl}/negocios` },
          { name: neighbour.name, url }
        ]}
      />

      <PageContainer className="pb-4 pt-5 sm:pb-6 sm:pt-8">
        <section className="rounded-[2rem] bg-brand-forest px-6 py-12 text-white sm:px-10 sm:py-16 lg:px-14">
          <p className="flex items-center gap-2 text-brand-label uppercase text-emerald-200">
            <MapPin className="size-4" />
            {neighbour.localities.join(" · ")}
          </p>
          <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
            O comércio local {neighbour.of}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-white/80 sm:text-lg">
            Encontre lojas, restaurantes e serviços {neighbour.in}.
          </p>
          <Button asChild size="lg" variant="secondary" className="mt-8">
            <Link href="/criar-negocio">
              Adicionar o meu negócio
              <ArrowRight className="ml-2 size-4" />
            </Link>
          </Button>
        </section>
      </PageContainer>

      <PageContainer className="space-y-14 pt-8">
        {located.length > 0 ? (
          <div>
            <BusinessGrid
              title={`Negócios ${neighbour.in}`}
              businesses={located}
            />
            {locatedTotal > located.length && (
              <div className="mt-8 text-center">
                <Button asChild size="lg">
                  <Link href={getBusinessesHref({ local: neighbour.slug })}>
                    Ver todos os {locatedTotal} negócios
                    <ArrowRight className="ml-2 size-4" />
                  </Link>
                </Button>
              </div>
            )}
          </div>
        ) : (
          <section className="rounded-2xl border border-dashed bg-card px-6 py-10 text-center">
            <h2 className="text-xl font-semibold">
              Seja o primeiro negócio {neighbour.of}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              Crie gratuitamente a página do seu negócio e apareça aqui.
            </p>
          </section>
        )}

        {serving.length > 0 && (
          <BusinessGrid
            title={`Também prestam serviços ${neighbour.in}`}
            businesses={serving}
          />
        )}
      </PageContainer>
    </main>
  );
}

function BusinessGrid({
  title,
  businesses
}: {
  title: string;
  businesses: React.ComponentProps<typeof BusinessHomeCard>["business"][];
}) {
  return (
    <section>
      <h2 className="text-brand-section-title text-brand-ink">{title}</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {businesses.map((business) => (
          <BusinessHomeCard key={business.id} business={business} />
        ))}
      </div>
    </section>
  );
}
