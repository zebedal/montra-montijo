import { cache } from "react";

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import CategoryBusinessesView from "@/components/categorias/CategoryBusinessView";
import CategoryHero from "@/components/categorias/CategoryHero";
import CategoryRequestBanner from "@/components/service-requests/CategoryRequestBanner";

import { getBusinessesByCategory } from "@/lib/queries/business";
import { getRequestBusinesses } from "@/lib/queries/request-businesses";
import { createClient } from "@/lib/supabase/server";

import BreadcrumbJsonLd from "@/components/seo/BreadcrumbJsonLd";
import CollectionPageJsonLd from "@/components/seo/CollectionPageJsonLd";
import { getLocalTitle } from "@/lib/local-title";
import {
  getCategoryDescription,
  getCategorySearchTitle
} from "@/lib/search-titles";
import {
  getRequestServiceByCategory,
  areServiceRequestsEnabled
} from "@/lib/service-request";
import { isServiceOpen } from "@/lib/service-request-routing";
import { getSiteUrl } from "@/lib/site-url";
import { TERRA } from "@/lib/terra";

type Props = {
  params: Promise<{
    slug: string;
  }>;
};

const getCategoryBySlug = cache(async (slug: string) => {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("categories")
    .select("id, name, slug, sector:business_sectors(name, slug)")
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    console.error("Erro ao obter a categoria:", error);
    return null;
  }

  return data;
});

/** O tipo de pedido desta categoria, só se já tiver quem o receba. */
async function getOpenRequestService(categorySlug: string) {
  const service = getRequestServiceByCategory(categorySlug);
  if (!service) return null;
  const businesses = (await getRequestBusinesses([service]))?.[service.slug];
  return businesses && isServiceOpen(businesses) ? service : null;
}

const getCategoryBusinesses = cache(getBusinessesByCategory);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);

  if (!category) {
    return {
      title: "Categoria não encontrada",
      robots: {
        index: false,
        follow: false
      }
    };
  }

  const businesses = await getCategoryBusinesses(category.slug);

  const title = getCategorySearchTitle(category.slug, category.name);

  const description = getCategoryDescription(
    getLocalTitle(category.name),
    businesses.map((business) => business.name)
  );

  const canonical = `/categorias/${category.slug}`;

  return {
    title,
    description,

    alternates: {
      canonical
    },

    openGraph: {
      title,
      description,
      url: canonical,
      type: "website",
      locale: "pt_PT",
      siteName: TERRA.siteName,
      images: ["/images/default-og-image.jpg"]
    },

    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/images/default-og-image.jpg"]
    },

    // Uma categoria vazia só entra no Google quando tiver um negócio.
    robots: {
      index: businesses.length > 0,
      follow: true
    }
  };
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;

  const category = await getCategoryBySlug(slug);

  if (!category) {
    notFound();
  }

  const businesses = await getCategoryBusinesses(category.slug);

  const requestService = areServiceRequestsEnabled()
    ? await getOpenRequestService(category.slug)
    : null;

  const siteUrl = getSiteUrl();

  const categoryUrl = `${siteUrl}/categorias/${category.slug}`;
  const sector = Array.isArray(category.sector)
    ? (category.sector[0] ?? null)
    : category.sector;

  return (
    <>
      <CollectionPageJsonLd
        name={getCategorySearchTitle(category.slug, category.name)}
        description={`${category.name}: negócios do concelho ${TERRA.of}.`}
        url={categoryUrl}
        items={businesses.map((business) => ({
          name: business.name,
          url: `${siteUrl}/negocio/${business.slug}`
        }))}
      />

      <BreadcrumbJsonLd
        items={[
          {
            name: "Início",
            url: siteUrl
          },
          {
            name: "Categorias",
            url: `${siteUrl}/categorias`
          },
          ...(sector
            ? [
                {
                  name: sector.name,
                  url: `${siteUrl}/setores/${sector.slug}`
                }
              ]
            : []),
          {
            name: category.name,
            url: categoryUrl
          }
        ]}
      />
      <main>
        <CategoryHero
          key={category.slug}
          title={category.name}
          slug={category.slug}
          businessCount={businesses.length}
          sector={sector}
        />

        {requestService && <CategoryRequestBanner service={requestService} />}

        <section
          aria-labelledby="category-businesses-heading"
          className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8"
        >
          <CategoryBusinessesView
            businesses={businesses}
            categoryName={category.name}
          />
        </section>
      </main>
    </>
  );
}
