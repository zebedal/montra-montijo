import { cache } from "react";

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, MapPin } from "lucide-react";

import BusinessHomeCard from "@/components/business/BusinessHomeCard";
import PageContainer from "@/components/PageContainer";
import BreadcrumbJsonLd from "@/components/seo/BreadcrumbJsonLd";
import CollectionPageJsonLd from "@/components/seo/CollectionPageJsonLd";
import { Button } from "@/components/ui/button";
import { getOpenLicensePhoto } from "@/lib/open-license-photos";
import { getZoneBusinesses } from "@/lib/queries/getZoneBusinesses";
import { getSiteUrl } from "@/lib/site-url";
import { TERRA } from "@/lib/terra";
import { cn, createSlug } from "@/lib/utils";
import { getZone } from "@/lib/zones";
import { PHOTOS } from "@/terra/photos";
import type { PublicBusiness } from "@/types/business";

type Props = {
  params: Promise<{ slug: string }>;
};

const getPageData = cache(async (slug: string) => {
  const zone = getZone(slug);
  return zone ? { zone, ...(await getZoneBusinesses(zone)) } : null;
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

  const { zone, businesses } = data;
  const title = zone.title;
  const description = `Lojas, restaurantes e serviços ${zone.in}. Veja contactos, moradas e horários, sem criar conta.`;
  const url = `/zonas/${zone.slug}`;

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
    robots: { index: businesses.length > 0, follow: true }
  };
}

export default async function ZonePage({ params }: Props) {
  const { slug } = await params;
  const data = await getPageData(slug);

  if (!data) notFound();

  const { zone, businesses, groups } = data;
  const photo = zone.photo && PHOTOS[zone.photo];
  const siteUrl = getSiteUrl();
  const url = `${siteUrl}/zonas/${zone.slug}`;

  return (
    <main className="min-h-[70vh] bg-brand-cream">
      <CollectionPageJsonLd
        name={zone.title}
        description={`Lojas, restaurantes e serviços ${zone.in}.`}
        url={url}
        items={businesses.map((business) => ({
          name: business.name,
          url: `${siteUrl}/negocio/${business.slug}`
        }))}
      />
      <BreadcrumbJsonLd
        items={[
          { name: "Início", url: siteUrl },
          { name: "Negócios", url: `${siteUrl}/negocios` },
          { name: zone.name, url }
        ]}
      />

      <PageContainer className="pb-4 pt-5 sm:pb-6 sm:pt-8">
        <section
          className={cn(
            "grid overflow-hidden rounded-[2rem] bg-brand-forest text-white",
            photo && "lg:grid-cols-[1.2fr_1fr]"
          )}
        >
          <div className="px-6 py-10 sm:px-10 sm:py-14 lg:px-14">
            <p className="flex items-center gap-2 text-brand-label uppercase text-emerald-200">
              <MapPin className="size-4" />
              {zone.name}
            </p>
            <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
              {zone.title}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-white/80 sm:text-lg">
              {zone.intro}
            </p>
          </div>
          {photo && (
            <div className="relative min-h-56">
              <Image
                src={photo.image}
                alt={photo.alt}
                fill
                preload
                placeholder="blur"
                sizes="(max-width: 1024px) 100vw, 45vw"
                className="object-cover"
              />
            </div>
          )}
        </section>

        {groups.length > 1 && (
          <nav aria-label="Tipos de negócio" className="mt-6">
            <ul className="flex flex-wrap gap-2">
              {groups.map(({ name, items }) => (
                <li key={name}>
                  <a
                    href={`#${createSlug(name)}`}
                    className="inline-flex min-h-11 items-center rounded-full border bg-card px-4 text-sm font-medium transition-colors hover:border-primary hover:text-primary"
                  >
                    {name} ({items.length})
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </PageContainer>

      <PageContainer className="space-y-14 pt-8">
        {groups.map(({ name, items }) => (
          <section key={name} id={createSlug(name)} className="scroll-mt-24">
            <h2 className="text-brand-section-title text-brand-ink">{name}</h2>
            <BusinessList businesses={items} />
          </section>
        ))}

        {zone.streets && (
          <section className="rounded-2xl border bg-card px-6 py-8 sm:px-10">
            <h2 className="text-xl font-semibold">Ruas incluídas nesta página</h2>
            <p className="mt-3 leading-7 text-muted-foreground">
              {zone.streets.join(", ")}.
            </p>
            {zone.association && (
              <p className="mt-5 leading-7 text-muted-foreground">
                {zone.association.text}{" "}
                <a
                  href={zone.association.url}
                  target="_blank"
                  rel="noopener"
                  className="font-medium text-brand-primary hover:underline"
                >
                  {zone.association.label}
                </a>
              </p>
            )}
          </section>
        )}

        <section className="rounded-2xl bg-brand-forest px-6 py-10 text-white sm:px-10">
          <h2 className="text-2xl font-bold">
            Tem um negócio {zone.in}?
          </h2>
          <p className="mt-3 max-w-xl leading-7 text-white/80">
            Crie a página dele de graça. Aparece aqui quando indicar a morada.
          </p>
          <Button asChild size="lg" variant="secondary" className="mt-6">
            <Link href="/criar-negocio">
              Adicionar o meu negócio
              <ArrowRight className="ml-2 size-4" />
            </Link>
          </Button>
        </section>
      </PageContainer>
    </main>
  );
}

/** Os cartões são para quem tem fotografia ou plano pago; os outros, uma linha. */
function BusinessList({ businesses }: { businesses: PublicBusiness[] }) {
  const cards = businesses.filter(
    (business) =>
      business.plan !== "free" ||
      business.logoUrl ||
      business.imageUrl ||
      getOpenLicensePhoto(business.slug)
  );
  const rows = businesses.filter((business) => !cards.includes(business));

  return (
    <>
      {cards.length > 0 && (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((business) => (
            <BusinessHomeCard key={business.id} business={business} />
          ))}
        </div>
      )}
      {rows.length > 0 && (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((business) => (
            <li key={business.id}>
              <Link
                href={`/negocio/${business.slug}`}
                className="flex h-full flex-col rounded-xl border bg-card px-4 py-3 transition-colors hover:border-primary"
              >
                <span className="font-semibold">{business.name}</span>
                <span className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                  {business.description || business.category?.name}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
