import { getLisbonDate } from "@/lib/lisbon-date";
import { PublicBusinessDetails } from "@/types/business";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAdminPreviewUserId } from "@/lib/auth/getAdminPreviewUserId";
import { SERVICE_AREAS } from "@/lib/service-areas";
import type { BusinessCampaign } from "@/lib/business-campaign";
import type { BusinessPlan } from "@/lib/business-plan";
import { MEDIA_BUCKET } from "@/lib/supabase/config";

type GetBusinessBySlugOptions = {
  supabase: SupabaseClient;
  slug: string;
};

type BusinessCategory = {
  id: string;
  name: string;
  slug: string;
  schema_org_type: string | null;
};

export type BusinessImage = {
  id: string;
  url: string;
  position: number;
};

export type BusinessHour = {
  day: string;
  open_time: string | null;
  close_time: string | null;
  is_closed: boolean;
  period_order: number;
};

export type BusinessFaq = {
  id: string;
  question: string;
  answer: string;
  position: number;
};

export type BusinessService = {
  id: string;
  name: string;
  description: string | null;
  price_type: "none" | "fixed" | "from" | "quote";
  price: number | null;
  position: number;
};

export type BusinessServiceArea = {
  slug: string;
  name: string;
};

export type BusinessSpecialty = {
  id: string;
  name: string;
  slug: string;
};

export type GetBusinessBySlugResult = {
  business: PublicBusinessDetails;
  images: BusinessImage[];
  hours: BusinessHour[];
  faqs: BusinessFaq[];
  services: BusinessService[];
  serviceAreas: BusinessServiceArea[];
  specialties: BusinessSpecialty[];
  campaign: BusinessCampaign | null;
};

type BusinessRow = {
  id: string;
  user_id: string;
  slug: string;
  name: string;
  description: string | null;
  logo_url: string | null;
  phone: string;
  whatsapp_phone: string | null;
  email: string | null;
  website: string | null;
  facebook: string | null;
  instagram: string | null;
  primary_cta_enabled: boolean;
  primary_cta_type: string | null;
  primary_cta_destination: string | null;
  primary_cta_url: string | null;
  primary_cta_message: string | null;
  street: string | null;
  number: string | null;
  postal_code: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  is_24_hours: boolean;
  is_visible: boolean;
  updated_at: string;
  plan: string;
  categories: BusinessCategory | BusinessCategory[] | null;
};

function normalizeCategory(
  category: BusinessRow["categories"]
): BusinessCategory | null {
  if (!category) {
    return null;
  }

  if (Array.isArray(category)) {
    return category[0] ?? null;
  }

  return category;
}

export async function getBusinessBySlug({
  supabase,
  slug
}: GetBusinessBySlugOptions): Promise<GetBusinessBySlugResult> {
  const adminPreviewUserId = await getAdminPreviewUserId();
  let businessQuery = supabase
    .from("businesses")
    .select(
      `
        id,
        user_id,
        slug,
        name,
        description,
        logo_url,
        phone,
        whatsapp_phone,
        email,
        website,
        facebook,
        instagram,
        street,
        number,
        postal_code,
        city,
        latitude,
        longitude,
        is_24_hours,
        is_visible,
        updated_at,
        plan,
        categories (
          id,
          name,
          slug,
          schema_org_type

        )
      `
    )
    .eq("slug", slug);

  businessQuery = adminPreviewUserId
    ? businessQuery.or(
        `is_visible.eq.true,user_id.eq.${adminPreviewUserId}`
      )
    : businessQuery.eq("is_visible", true);

  const { data, error: businessError } = await businessQuery.maybeSingle();

  if (businessError) {
    throw new Error(
      `Não foi possível obter o negócio: ${businessError.message}`
    );
  }

  if (!data) {
    throw new Error("Negócio não encontrado.");
  }

  const { data: primaryCta } = await supabase
    .from("businesses")
    .select(
      "primary_cta_enabled, primary_cta_type, primary_cta_destination, primary_cta_url, primary_cta_message"
    )
    .eq("id", data.id)
    .maybeSingle();

  const business = {
    ...data,
    primary_cta_enabled: primaryCta?.primary_cta_enabled ?? false,
    primary_cta_type: primaryCta?.primary_cta_type ?? null,
    primary_cta_destination: primaryCta?.primary_cta_destination ?? null,
    primary_cta_url: primaryCta?.primary_cta_url ?? null,
    primary_cta_message: primaryCta?.primary_cta_message ?? null
  } as unknown as BusinessRow;

  const logoUrl = business.logo_url
    ? supabase.storage.from(MEDIA_BUCKET).getPublicUrl(business.logo_url)
        .data.publicUrl
    : null;

  const [
    imagesResult,
    hoursResult,
    faqsResult,
    servicesResult,
    serviceAreasResult,
    specialtiesResult,
    campaignResult
  ] = await Promise.all([
    supabase
      .from("business_images")
      .select("id, url, position")
      .eq("business_id", business.id)
      .order("position", {
        ascending: true
      }),

    supabase
      .from("business_hours")
      .select("day, open_time, close_time, is_closed, period_order")
      .eq("business_id", business.id)
      .order("period_order", {
        ascending: true
      }),

    supabase
      .from("business_faqs")
      .select("id, question, answer, position")
      .eq("business_id", business.id)
      .order("position", { ascending: true }),

    supabase
      .from("business_services")
      .select("id, name, description, price_type, price, position")
      .eq("business_id", business.id)
      .order("position", { ascending: true }),

    supabase
      .from("business_service_areas")
      .select("area_slug")
      .eq("business_id", business.id),

    supabase
      .from("business_specialties")
      .select("specialty:specialties(id, name, slug)")
      .eq("business_id", business.id),

    supabase
      .from("business_campaigns")
      .select("*")
      .eq("business_id", business.id)
      .eq("is_active", true)
      .lte("starts_on", getLisbonDate())
      .gte("ends_on", getLisbonDate())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
    ]);

  if (imagesResult.error) {
    console.error("Erro ao obter as imagens do negócio:", imagesResult.error);
  }

  if (hoursResult.error) {
    console.error("Erro ao obter os horários do negócio:", hoursResult.error);
  }

  if (faqsResult.error) {
    console.error("Erro ao obter as perguntas frequentes:", faqsResult.error);
  }

  if (servicesResult.error) {
    console.error("Erro ao obter os serviços:", servicesResult.error);
  }

  if (serviceAreasResult.error) {
    console.error(
      "Erro ao obter as áreas de atuação:",
      serviceAreasResult.error
    );
  }

  if (specialtiesResult.error) {
    console.error("Erro ao obter as especialidades:", specialtiesResult.error);
  }

  const images: BusinessImage[] = (imagesResult.data ?? []).map((image) => ({
    id: image.id,
    position: image.position ?? 0,
    url: supabase.storage.from(MEDIA_BUCKET).getPublicUrl(image.url).data
      .publicUrl
  }));

  const hours: BusinessHour[] = (hoursResult.data ?? []).map((hour) => ({
    day: hour.day,
    open_time: hour.open_time,
    close_time: hour.close_time,
    is_closed: hour.is_closed,
    period_order: hour.period_order ?? 0
  }));

  const faqs: BusinessFaq[] = (faqsResult.data ?? []).map((faq) => ({
    id: faq.id,
    question: faq.question,
    answer: faq.answer,
    position: faq.position ?? 0
  }));

  const services: BusinessService[] = (servicesResult.data ?? []).map(
    (service) => ({
      id: service.id,
      name: service.name,
      description: service.description,
      price_type: service.price_type,
      price: service.price === null ? null : Number(service.price),
      position: service.position ?? 0
    })
  );

  const selectedAreaSlugs = new Set(
    (serviceAreasResult.data ?? []).map((area) => area.area_slug)
  );
  const serviceAreas: BusinessServiceArea[] = SERVICE_AREAS.filter(
    (area) => selectedAreaSlugs.has(area.slug)
  ).map((area) => ({ ...area }));
  const specialties: BusinessSpecialty[] = (specialtiesResult.data ?? [])
    .map((item) =>
      Array.isArray(item.specialty)
        ? (item.specialty[0] ?? null)
        : item.specialty
    )
    .filter((item): item is BusinessSpecialty => Boolean(item));
  const campaign = campaignResult.data
    ? ({
        ...campaignResult.data,
        image_path: supabase.storage
          .from(MEDIA_BUCKET)
          .getPublicUrl(campaignResult.data.image_path).data.publicUrl
      } as BusinessCampaign)
    : null;

  return {
    business: {
      id: business.id,
      user_id: business.user_id,
      slug: business.slug,
      name: business.name,
      description: business.description,
      logo_url: logoUrl,
      phone: business.phone,
      whatsapp_phone: business.whatsapp_phone,
      email: business.email,
      website: business.website,
      facebook: business.facebook,
      instagram: business.instagram,
      primary_cta_enabled: business.primary_cta_enabled ?? false,
      primary_cta_type: business.primary_cta_type,
      primary_cta_destination: business.primary_cta_destination,
      primary_cta_url: business.primary_cta_url,
      primary_cta_message: business.primary_cta_message,
      street: business.street,
      number: business.number,
      postal_code: business.postal_code,
      city: business.city,
      latitude: business.latitude,
      longitude: business.longitude,
      is_24_hours: business.is_24_hours,
      is_visible: business.is_visible,
      updated_at: business.updated_at,
      plan: business.plan as BusinessPlan,
      category: normalizeCategory(business.categories)
    },
    images,
    hours,
    faqs,
    services,
    serviceAreas,
    specialties,
    campaign
  };
}
