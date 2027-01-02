import type { MetadataRoute } from "next";

import { isNearbyMapEnabled } from "@/lib/feature-flags";
import { fetchAllRows } from "@/lib/fetch-all-rows";
import { BUSINESSES_PER_PAGE } from "@/lib/queries/getPublicBusinesses";
import { NEIGHBOURS } from "@/lib/neighbours";
import { areServiceRequestsEnabled } from "@/lib/service-request";
import { getSiteUrl } from "@/lib/site-url";
import { TERRA } from "@/lib/terra";
import { getZoneByAddress, ZONES } from "@/lib/zones";
import { supabaseAdmin } from "@/lib/supabase/admin";

const siteUrl = getSiteUrl();

// Gerado a cada pedido: com revalidate, a versão em cache ficava parada desde a
// publicação e os eventos e negócios novos não chegavam ao Google.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      changeFrequency: "daily",
      priority: 1
    },
    {
      url: `${siteUrl}/negocios`,
      changeFrequency: "daily",
      priority: 0.9
    },
    {
      url: `${siteUrl}/categorias`,
      changeFrequency: "weekly",
      priority: 0.8
    },
    {
      url: `${siteUrl}/eventos`,
      changeFrequency: "daily",
      priority: 0.8
    },
    {
      url: `${siteUrl}/eventos/fim-de-semana`,
      changeFrequency: "daily",
      priority: 0.8
    },
    {
      url: `${siteUrl}/criar-negocio`,
      changeFrequency: "monthly",
      priority: 0.7
    },
    {
      url: `${siteUrl}/plano-destaque`,
      changeFrequency: "monthly",
      priority: 0.7
    },
    {
      url: `${siteUrl}/campanhas`,
      changeFrequency: "monthly",
      priority: 0.7
    },
    {
      url: `${siteUrl}/sobre`,
      changeFrequency: "monthly",
      priority: 0.5
    },
    {
      url: `${siteUrl}/contactos`,
      changeFrequency: "monthly",
      priority: 0.5
    }
  ];

  if (isNearbyMapEnabled()) {
    staticPages.push({
      url: `${siteUrl}/perto-de-mim`,
      changeFrequency: "daily",
      priority: 0.8
    });
  }

  if (TERRA.appInterestSegmentId) {
    staticPages.push({
      url: `${siteUrl}/app`,
      changeFrequency: "monthly",
      priority: 0.6
    });
  }

  const [categoriesResult, sectorsResult, businessesResult, eventsResult] = await Promise.all([
    // Só categorias e setores com negócios visíveis: as páginas vazias têm noindex.
    supabaseAdmin
      .from("categories")
      .select("slug, businesses!inner(id)")
      .eq("businesses.is_visible", true)
      .not("slug", "is", null),

    supabaseAdmin
      .from("business_sectors")
      .select("slug, categories!inner(businesses!inner(id))")
      .eq("categories.businesses.is_visible", true)
      .not("slug", "is", null),

    fetchAllRows((from, to) =>
      supabaseAdmin
        .from("businesses")
        .select("slug, street, city, updated_at, created_at")
        .eq("is_visible", true)
        .not("slug", "is", null)
        .order("id")
        .range(from, to)
    ),

    supabaseAdmin
      .from("events")
      .select("slug, updated_at, created_at, event_date")
      .not("slug", "is", null)
      .gte(
        "event_end_date",
        new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
      )
      .order("event_date", {
        ascending: true
      })
  ]);

  // Um sitemap incompleto parece ao Google que as páginas foram retiradas.
  // Com um erro, ele mantém a versão anterior e volta a tentar.
  const error =
    categoriesResult.error ??
    sectorsResult.error ??
    businessesResult.error ??
    eventsResult.error;

  if (error) {
    throw new Error("Erro ao gerar o sitemap.", { cause: error });
  }

  const categoryPages: MetadataRoute.Sitemap =
    categoriesResult.data?.map((category) => ({
      url: `${siteUrl}/categorias/${category.slug}`,
      changeFrequency: "weekly",
      priority: 0.8
    })) ?? [];

  const sectorPages: MetadataRoute.Sitemap =
    sectorsResult.data?.map((sector) => ({
      url: `${siteUrl}/setores/${sector.slug}`,
      changeFrequency: "weekly",
      priority: 0.8
    })) ?? [];

  const businessPages: MetadataRoute.Sitemap =
    businessesResult.data.map((business) => ({
      url: `${siteUrl}/negocio/${business.slug}`,
      lastModified: business.updated_at ?? business.created_at ?? undefined,
      changeFrequency: "weekly",
      priority: 0.7
    }));

  const neighbourPages: MetadataRoute.Sitemap = NEIGHBOURS.filter(
    ({ localities }) =>
      businessesResult.data.some(({ city }) => localities.includes(city))
  ).map(({ slug }) => ({
    url: `${siteUrl}/concelhos/${slug}`,
    changeFrequency: "weekly",
    priority: 0.8
  }));

  const zonePages: MetadataRoute.Sitemap = ZONES.filter((zone) =>
    businessesResult.data.some(
      (business) => getZoneByAddress(business) === zone
    )
  ).map(({ slug }) => ({
    url: `${siteUrl}/zonas/${slug}`,
    changeFrequency: "weekly",
    priority: 0.8
  }));

  const totalBusinesses = businessesResult.data.length;

  const totalBusinessPages = Math.ceil(totalBusinesses / BUSINESSES_PER_PAGE);

  const businessPaginationPages: MetadataRoute.Sitemap = Array.from(
    {
      length: Math.max(totalBusinessPages - 1, 0)
    },
    (_, index) => {
      const page = index + 2;

      return {
        url: `${siteUrl}/negocios?page=${page}`,
        changeFrequency: "daily",
        priority: 0.7
      };
    }
  );

  const eventPages: MetadataRoute.Sitemap =
    eventsResult.data?.map((event) => ({
      url: `${siteUrl}/eventos/${event.slug}`,
      lastModified: event.updated_at ?? event.created_at ?? undefined,
      changeFrequency: "daily",
      priority: 0.7
    })) ?? [];

  const requestPages: MetadataRoute.Sitemap = areServiceRequestsEnabled()
    ? [
        {
          url: `${siteUrl}/fazer-pedido`,
          changeFrequency: "monthly",
          priority: 0.8
        }
      ]
    : [];

  return [
    ...staticPages,
    ...requestPages,
    ...zonePages,
    ...neighbourPages,
    ...businessPaginationPages,
    ...sectorPages,
    ...categoryPages,
    ...businessPages,
    ...eventPages
  ];
}
