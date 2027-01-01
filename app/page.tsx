import type { Metadata } from "next";

import BusinessCategories from "@/components/business/BusinessCategories";
import FeaturedBusinesses from "@/components/business/FeaturedBusinesses";
import NewBusinesses from "@/components/business/NewBusinesses";
import { getLisbonDate } from "@/lib/lisbon-date";
import { Hero } from "@/components/HeroBanner";
import RequestStarter from "@/components/service-requests/RequestStarter";
import { getRequestBusinesses } from "@/lib/queries/request-businesses";
import { areServiceRequestsEnabled } from "@/lib/service-request";
import { getOpenServices } from "@/lib/service-request-routing";

import { getPublicStorageUrl } from "@/lib/helpers";
import { createClient } from "@/lib/supabase/server";

import type { PublicBusiness } from "@/types/business";
import WhyMontra from "@/components/WhyMontra";
import BusinessCta from "@/components/BusinessCta";
import WebsiteJsonLd from "@/components/seo/WebsiteJsonLd";
import OrganizationJsonLd from "@/components/seo/OrganizationJsonLd";
import UpcomingEventsSection from "@/components/UpcomingEvents";
import { isNearbyMapEnabled } from "@/lib/feature-flags";
import { getSiteUrl } from "@/lib/site-url";
import { getAdminPreviewUserId } from "@/lib/auth/getAdminPreviewUserId";
import { CampaignCarouselSection, type CampaignCarouselItem } from "@/components/business/CampaignCarouselSection";
import type {
  CampaignCtaType,
  CampaignType
} from "@/lib/business-campaign";
import { TERRA } from "@/lib/terra";
import { SHARE_IMAGE_ALT } from "@/terra/photos";

const homeDescription =
  `Encontre lojas, restaurantes, empresas e serviços ${TERRA.in}. Veja contactos, moradas e horários do comércio local, sem criar conta.`;

export const metadata: Metadata = {
  title: {
    absolute:
      `Lojas, serviços e comércio local ${TERRA.in} | ${TERRA.siteName}`
  },

  description: homeDescription,

  alternates: {
    canonical: "/"
  },

  openGraph: {
    title: `Lojas, serviços e comércio local ${TERRA.in}`,
    description: homeDescription,
    url: "/",
    type: "website",
    locale: "pt_PT",
    siteName: TERRA.siteName,
    images: [
      {
        url: "/images/default-og-image.jpg",
        width: 1200,
        height: 630,
        alt: SHARE_IMAGE_ALT
      }
    ]
  },

  twitter: {
    card: "summary_large_image",
    title: `Lojas, serviços e comércio local ${TERRA.in}`,
    description: homeDescription,
    images: ["/images/default-og-image.jpg"]
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1
    }
  }
};

type BusinessRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  city: string | null;
  plan: "free" | "featured" | "premium";
  created_at: string;
  images: {
    url: string;
    position: number | null;
  }[];
  specialties: {
    specialty:
      | { id: string; name: string; slug: string }
      | { id: string; name: string; slug: string }[]
      | null;
  }[];
  category: {
    name: string;
    slug: string;
  } | null;
};

function mapBusiness(
  business: BusinessRow,
  campaignBusinessIds: Set<string>
): PublicBusiness {
  const firstImage = [...(business.images ?? [])].sort(
    (a, b) => (a.position ?? 0) - (b.position ?? 0)
  )[0];

  return {
    id: business.id,
    name: business.name,
    slug: business.slug,
    description: business.description,
    logoUrl: getPublicStorageUrl(business.logo_url),
    imageUrl: getPublicStorageUrl(firstImage?.url),
    specialties: (business.specialties ?? [])
      .map((item) =>
        Array.isArray(item.specialty)
          ? (item.specialty[0] ?? null)
          : item.specialty
      )
      .filter((item): item is NonNullable<typeof item> => Boolean(item)),
    city: business.city,
    plan: business.plan,
    hasActiveCampaign: campaignBusinessIds.has(business.id),
    category: business.category
  };
}

export default async function Home() {
  const supabase = await createClient();
  const adminPreviewUserId = await getAdminPreviewUserId();
  let categoriesQuery = supabase.from("categories").select(`
    id,
    name,
    slug,
    businesses (id)
  `);
  let sectorsQuery = supabase.from("business_sectors").select(`
    id,
    name,
    slug,
    position,
    categories (
      businesses (id)
    )
  `);

  let featuredQuery = supabase
    .from("businesses")
    .select(
      `id,name,slug,description,logo_url,city,plan,created_at,images:business_images(url,position),specialties:business_specialties(specialty:specialties(id,name,slug)),category:categories(name,slug)`
    )
    .in("plan", ["featured", "premium"]);
  let newestQuery = supabase
    .from("businesses")
    .select(
      `id,name,slug,description,logo_url,city,plan,created_at,images:business_images(url,position),specialties:business_specialties(specialty:specialties(id,name,slug)),category:categories(name,slug)`
    );

  if (adminPreviewUserId) {
    const previewFilter = `is_visible.eq.true,user_id.eq.${adminPreviewUserId}`;
    featuredQuery = featuredQuery.or(previewFilter);
    newestQuery = newestQuery.or(previewFilter);
  } else {
    categoriesQuery = categoriesQuery.eq("businesses.is_visible", true);
    sectorsQuery = sectorsQuery.eq("categories.businesses.is_visible", true);
    featuredQuery = featuredQuery.eq("is_visible", true);
    newestQuery = newestQuery.eq("is_visible", true);
  }

  const [
    { data: categoriesData, error: categoriesError },
    { data: sectorsData, error: sectorsError },
    { data: featuredData, error: featuredError },
    { data: newestData, error: newestError },
    { data: campaignsData, error: campaignsError }
  ] = await Promise.all([
    categoriesQuery,

    sectorsQuery.order("position", { ascending: true }),

    featuredQuery
      .order("created_at", {
        ascending: false
      })
      .limit(6),

    newestQuery
      .order("created_at", {
        ascending: false
      })
      .limit(12),

    supabase
      .from("business_campaigns")
      .select("id,title,description,type,image_path,ends_on,cta_type,cta_destination,cta_url,cta_message,business:businesses(id,name,slug,whatsapp_phone,user_id)")
      .eq("is_active", true)
      .lte("starts_on", getLisbonDate())
      .gte("ends_on", getLisbonDate())
      .order("created_at", { ascending: false })
  ]);

  if (categoriesError) {
    console.error("Erro ao obter categorias populares:", categoriesError);
  }

  if (sectorsError && sectorsError.code !== "PGRST205") {
    console.error("Erro ao obter setores:", sectorsError);
  }

  if (featuredError) {
    console.error("Erro ao obter negócios em destaque:", featuredError);
  }

  if (newestError) {
    console.error("Erro ao obter novos negócios:", newestError);
  }

  if (campaignsError) {
    console.error("Erro ao obter campanhas:", campaignsError);
  }

  const homepageCampaignsData = (campaignsData ?? []).filter((item) => {
    const business = Array.isArray(item.business)
      ? item.business[0]
      : item.business;

    const belongsToAdmin =
      Boolean(process.env.ADMIN_USER_ID) &&
      business?.user_id === process.env.ADMIN_USER_ID;

    return !belongsToAdmin || Boolean(adminPreviewUserId);
  });

  const popularCategories =
    categoriesData
      ?.map((category) => ({
        id: category.id,
        name: category.name,
        slug: category.slug,
        businessCount: category.businesses?.length ?? 0
      }))
      .sort((a, b) => b.businessCount - a.businessCount)
      .slice(0, 9) ?? [];

  const allSectors = (sectorsData ?? []).map((sector) => ({
    id: sector.id,
    name: sector.name,
    slug: sector.slug,
    businessCount: (sector.categories ?? []).reduce(
      (total, category) => total + (category.businesses?.length ?? 0),
      0
    )
  }));

  const populatedSectors = allSectors.filter(
    (sector) => sector.businessCount > 0
  );
  const additionalSectors = allSectors
    .filter((sector) => sector.businessCount === 0)
    .slice(0, Math.max(0, 9 - populatedSectors.length));
  const homepageSectorIds = new Set(
    [...populatedSectors, ...additionalSectors].map((sector) => sector.id)
  );
  const sectors = allSectors
    .filter((sector) => homepageSectorIds.has(sector.id))
    .slice(0, 9);

  const campaignBusinessIds = new Set(
    homepageCampaignsData.flatMap((item) => {
      const business = Array.isArray(item.business)
        ? item.business[0]
        : item.business;
      return business?.id ? [business.id] : [];
    })
  );

  const featuredBusinesses = (
    (featuredData ?? []) as unknown as BusinessRow[]
  ).map((business) => mapBusiness(business, campaignBusinessIds));

  /*
   * Evita apresentar os mesmos negócios Premium
   * nas secções de destaque e de novos negócios.
   */
  const featuredIds = new Set(
    featuredBusinesses.map((business) => business.id)
  );

  const newBusinesses = ((newestData ?? []) as unknown as BusinessRow[])
    .filter((business) => !featuredIds.has(business.id))
    .slice(0, 6)
    .map((business) => mapBusiness(business, campaignBusinessIds));

  // Sem nenhum negócio que os receba, não se convida a fazer pedidos.
  const openServices = areServiceRequestsEnabled()
    ? getOpenServices((await getRequestBusinesses()) ?? {}).map(
        ({ slug, label }) => ({ slug, label })
      )
    : [];

  const siteUrl = getSiteUrl();
  const campaigns: CampaignCarouselItem[] = homepageCampaignsData.flatMap((item) => {
    const business = Array.isArray(item.business)
      ? item.business[0]
      : item.business;
    const imageUrl = getPublicStorageUrl(item.image_path);
    if (!business || !imageUrl) return [];
    return [{
      id: item.id,
      title: item.title,
      description: item.description,
      type: item.type as CampaignType,
      imageUrl,
      endsOn: item.ends_on,
      businessName: business.name,
      businessSlug: business.slug,
      businessId: business.id,
      ctaType: item.cta_type as CampaignCtaType | null,
      ctaDestination: item.cta_destination as "url" | "whatsapp" | null,
      ctaUrl: item.cta_url,
      ctaMessage: item.cta_message,
      whatsappPhone: business.whatsapp_phone
    }];
  });

  return (
    <main>
      <OrganizationJsonLd url={siteUrl} />

      <WebsiteJsonLd url={siteUrl} />
      <Hero showNearbyLink={isNearbyMapEnabled()} />
      {openServices.length > 0 && <RequestStarter services={openServices} />}

      <BusinessCategories
        categories={sectors.length > 0 ? sectors : popularCategories}
        mode={sectors.length > 0 ? "sectors" : "categories"}
      />

      <FeaturedBusinesses businesses={featuredBusinesses} />
      <CampaignCarouselSection campaigns={campaigns} />
      <UpcomingEventsSection />
      <NewBusinesses businesses={newBusinesses} />

      <WhyMontra />
      <BusinessCta />
    </main>
  );
}
