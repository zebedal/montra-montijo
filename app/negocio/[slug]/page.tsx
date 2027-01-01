import { cache } from "react";

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import BusinessBreadcrumb from "@/components/business/BusinessBreadcrumb";
import { BusinessContact } from "@/components/business/BusinessContact";
import { BusinessGallery } from "@/components/business/BusinessImageGallery";
import { OpenLicensePhotoFigure } from "@/components/business/OpenLicensePhotoFigure";
import { getOpenLicensePhoto } from "@/lib/open-license-photos";
import { BusinessHeader } from "@/components/business/BusinessHeader";
import { BusinessHours } from "@/components/business/BusinessHours";
import { BusinessFaqs } from "@/components/business/BusinessFaqs";
import { BusinessServices } from "@/components/business/BusinessServices";
import { BusinessOwnerCompletion } from "@/components/business/BusinessOwnerCompletion";
import { BusinessMap } from "@/components/business/BusinessMap";
import { BusinessServiceAreas } from "@/components/business/BusinessServiceAreas";
import { BusinessPageTracker } from "@/components/business/BusinessPageTracker";
import { BusinessPrimaryCta } from "@/components/business/BusinessPrimaryCta";
import { BusinessCampaign } from "@/components/business/BusinessCampaign";
import { BusinessQuoteRequest } from "@/components/business/BusinessQuoteRequest";

import { getBusinessBySlug } from "@/lib/queries/getBusinessBySlug";
import { createClient } from "@/lib/supabase/server";
import LocalBusinessJsonLd from "@/components/seo/LocalBusinessJsonLd";
import BreadcrumbJsonLd from "@/components/seo/BreadcrumbJsonLd";
import { getRelatedBusinesses } from "@/lib/queries/getRelatedBusinesses";
import RelatedBusinesses from "@/components/business/RelatedBusinesses";
import BusinessClaimButton from "@/components/business/BusinessClaimButton";
import BusinessOwnerPremiumBanner from "@/components/business/BusinessOwnerPremiumBanner";
import { shouldSuggestFeaturedPlan } from "@/lib/monthly-report";
import { getRecentBusinessActivity } from "@/lib/queries/getRecentBusinessActivity";
import { getSiteUrl } from "@/lib/site-url";
import { getLocalTitle } from "@/lib/local-title";
import { getAdminPreviewUserId } from "@/lib/auth/getAdminPreviewUserId";
import { getBusinessTrustSignals } from "@/lib/business-trust-signals";
import { BusinessSectionNavigation } from "@/components/business/BusinessSectionNavigation";
import { BusinessMobileActions } from "@/components/business/BusinessMobileActions";
import { StickyBusinessHours } from "@/components/business/StickyBusinessHours";

interface Props {
  params: Promise<{
    slug: string;
  }>;
}

function createDescription({
  businessName,
  categoryName,
  description
}: {
  businessName: string;
  categoryName?: string | null;
  description?: string | null;
}) {
  if (description) {
    const normalizedDescription = description.replace(/\s+/g, " ").trim();

    if (normalizedDescription.length <= 155) {
      return normalizedDescription;
    }

    return `${normalizedDescription.slice(0, 152).trimEnd()}...`;
  }

  if (categoryName) {
    return `Conheça ${businessName}, um negócio de ${categoryName.toLowerCase()} no Montijo. Consulte contactos, localização, horário e outras informações.`;
  }

  return `Conheça ${businessName}, um negócio local no Montijo. Consulte contactos, localização, horário e outras informações na Montra Montijo.`;
}

const getBusinessPageData = cache(async (slug: string) => {
  const supabase = await createClient();

  try {
    return await getBusinessBySlug({
      supabase,
      slug
    });
  } catch (error) {
    console.error("Erro ao obter o negócio:", error);
    return null;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;

  const result = await getBusinessPageData(slug);
  const business = result?.business;
  const businessImages = result?.images ?? [];

  if (!business) {
    return {
      title: "Negócio não encontrado",
      description:
        "O negócio que procura não está disponível na Montra Montijo.",
      robots: {
        index: false,
        follow: false
      }
    };
  }

  const siteUrl = getSiteUrl();

  const title = getLocalTitle(business.name);

  const description = createDescription({
    businessName: business.name,
    categoryName: business.category?.name,
    description: business.description
  });

  const canonical = `${siteUrl}/negocio/${business.slug}`;

  const shareImage =
    businessImages[0]?.url ??
    business.logo_url ??
    `${siteUrl}/images/default-og-image.jpg`;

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
      siteName: "Montra Montijo",
      images: [
        {
          url: shareImage,
          width: 1200,
          height: 630,
          alt: `${business.name} na Montra Montijo`
        }
      ]
    },

    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [shareImage]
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
}

export default async function BusinessPage({ params }: Props) {
  const { slug } = await params;

  const result = await getBusinessPageData(slug);

  if (!result) {
    notFound();
  }

  const {
    business,
    images,
    hours,
    faqs,
    services,
    serviceAreas,
    specialties,
    campaign
  } = result;

  const supabase = await createClient();

  const {
    data: { user }
  } = await supabase.auth.getUser();

  // As fotografias do dono têm sempre prioridade sobre as de licença aberta.
  const openLicensePhoto =
    images.length === 0 ? getOpenLicensePhoto(business.slug) : null;
  const isBusinessOwner = Boolean(user) && business.user_id === user?.id;
  const isClaimable =
    !business.user_id || business.user_id === process.env.ADMIN_USER_ID;
  const adminPreviewUserId = await getAdminPreviewUserId();

  // Como no relatório mensal, o plano só é sugerido depois de haver resultados.
  const recentActivity =
    isBusinessOwner && business.plan === "free"
      ? await getRecentBusinessActivity(supabase, business.id)
      : null;
  const planSuggestion =
    recentActivity &&
    shouldSuggestFeaturedPlan({ plan: business.plan, ...recentActivity })
      ? recentActivity
      : null;
  const canReceiveQuoteRequests = Boolean(
    business.user_id &&
    business.user_id !== process.env.ADMIN_USER_ID &&
    !isBusinessOwner
  );
  const isManagedByOwner = Boolean(
    business.user_id && business.user_id !== process.env.ADMIN_USER_ID
  );
  const trustSignals = getBusinessTrustSignals({
    managedByOwner: isManagedByOwner,
    updatedAt: business.updated_at,
    hasWhatsApp: Boolean(business.whatsapp_phone),
    is24Hours: business.is_24_hours,
    servesAtCustomerLocation: serviceAreas.length > 0,
    acceptsQuoteRequests: isManagedByOwner
  });
  const hasContacts = Boolean(
    business.phone ||
    business.whatsapp_phone ||
    business.email ||
    business.website ||
    business.instagram ||
    business.facebook ||
    business.street
  );

  const completedProfileItems = [
    (business.description?.trim().length ?? 0) >= 80,
    Boolean(business.logo_url),
    images.length > 0,
    business.is_24_hours || hours.length > 0,
    services.length > 0,
    faqs.length > 0
  ].filter(Boolean).length;

  const profileCompletion = Math.round((completedProfileItems / 6) * 100);

  const relatedBusinesses = business.category
    ? await getRelatedBusinesses({
        supabase,
        businessId: business.id,
        categoryId: business.category.id,
        adminPreviewUserId,
        limit: 3
      })
    : [];

  const siteUrl = getSiteUrl();

  const businessUrl = `${siteUrl}/negocio/${business.slug}`;

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 pt-8 pb-28 sm:px-6 lg:px-8 lg:pb-8">
      <LocalBusinessJsonLd
        business={business}
        hours={hours}
        serviceAreas={serviceAreas}
      />
      <BusinessPageTracker businessId={business.id} />

      {business.category && (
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
            {
              name: business.category.name,
              url: `${siteUrl}/categorias/${business.category.slug}`
            },
            {
              name: business.name,
              url: businessUrl
            }
          ]}
        />
      )}

      {business.category && (
        <BusinessBreadcrumb
          category={business.category}
          businessName={business.name}
        />
      )}

      <BusinessSectionNavigation
        items={[
          { href: "#visao-geral", label: "Visão geral" },
          { href: "#galeria", label: "Galeria" },
          {
            href: "#servicos",
            label: "Serviços",
            visible: services.length > 0
          },
          { href: "#mapa", label: "Localização" },
          {
            href: "#areas-servico",
            label: "Áreas de serviço",
            visible: serviceAreas.length > 0
          },
          { href: "#contactos", label: "Contactos", visible: hasContacts },
          { href: "#horario", label: "Horário" },
          {
            href: "#perguntas-frequentes",
            label: "Perguntas frequentes",
            visible: faqs.length > 0
          }
        ]}
      />

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <BusinessHeader
            business={business}
            specialties={specialties}
            trustSignals={trustSignals}
            businessUrl={businessUrl}
            isBusinessOwner={isBusinessOwner}
          />
          <BusinessPrimaryCta business={business} />
          <BusinessCampaign
            campaign={campaign}
            businessId={business.id}
            whatsappPhone={business.whatsapp_phone}
          />
          {isClaimable && (
            <BusinessClaimButton
              businessId={business.id}
              businessName={business.name}
              businessSlug={business.slug}
              currentOwnerUserId={business.user_id}
              prominent
            />
          )}
          {isBusinessOwner && (
            <BusinessOwnerCompletion
              businessId={business.id}
              completion={profileCompletion}
            />
          )}
          {planSuggestion && (
            <BusinessOwnerPremiumBanner
              business={business}
              activity={planSuggestion}
            />
          )}
          {openLicensePhoto ? (
            <OpenLicensePhotoFigure
              photo={openLicensePhoto}
              businessId={business.id}
              businessName={business.name}
              isBusinessOwner={isBusinessOwner}
            />
          ) : (
            <BusinessGallery
              images={images}
              businessId={business.id}
              businessSlug={business.slug}
              isBusinessOwner={isBusinessOwner}
              isClaimable={isClaimable}
            />
          )}
          <BusinessMap
            businessId={business.id}
            businessName={business.name}
            latitude={business.latitude}
            longitude={business.longitude}
          />
          <BusinessServiceAreas areas={serviceAreas} />
          <BusinessServices
            services={services}
            canRequestQuote={canReceiveQuoteRequests}
          />
          <BusinessFaqs faqs={faqs} />
        </div>

        <div className="min-w-0 space-y-6">
          {canReceiveQuoteRequests && (
            <BusinessQuoteRequest
              businessId={business.id}
              businessName={business.name}
              phone={business.phone}
              whatsappPhone={business.whatsapp_phone}
            />
          )}
          <BusinessContact business={business} />

          <StickyBusinessHours>
            <BusinessHours hours={hours} is24Hours={business.is_24_hours} />
          </StickyBusinessHours>
        </div>
      </div>

      {!isBusinessOwner && !canReceiveQuoteRequests && (
        <BusinessMobileActions
          businessId={business.id}
          businessName={business.name}
          phone={business.phone}
          whatsappPhone={business.whatsapp_phone}
        />
      )}

      {business.category && (
        <RelatedBusinesses
          businesses={relatedBusinesses}
          categoryName={business.category.name}
          categorySlug={business.category.slug}
        />
      )}
    </main>
  );
}
