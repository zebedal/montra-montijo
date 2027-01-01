import Image from "next/image";
import Link from "next/link";

import { Building2, MapPin, Megaphone } from "lucide-react";

import FavoriteButton from "@/components/business/FavoriteButton";
import { BusinessSpecialtyChips } from "@/components/business/BusinessSpecialtyChips";
import { Badge } from "@/components/ui/badge";
import { BusinessPlanBadge } from "@/components/business/BusinessPlanBadge";

import { getOpenLicensePhoto } from "@/lib/open-license-photos";
import type { PublicBusiness } from "@/types/business";

type Props = {
  business: PublicBusiness;
  showPremiumBadge?: boolean;
};

export default function BusinessHomeCard({
  business,
  showPremiumBadge = true
}: Props) {
  const ownImageUrl = business.logoUrl ?? business.imageUrl;
  const openLicensePhoto = ownImageUrl
    ? null
    : getOpenLicensePhoto(business.slug);
  const cardImageUrl = ownImageUrl ?? openLicensePhoto?.src;

  return (
    <article className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-primary/30 hover:shadow-md">
      <Link
        href={`/negocio/${business.slug}`}
        className="flex h-full min-w-0 flex-col"
      >
        <div className="relative aspect-16/10 overflow-hidden bg-muted">
          {cardImageUrl ? (
            <Image
              src={cardImageUrl}
              alt={
                business.logoUrl
                  ? `Logótipo de ${business.name}`
                  : `Fotografia de ${business.name}`
              }
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <Building2 className="h-12 w-12 text-muted-foreground/50" />
            </div>
          )}

          {openLicensePhoto && (
            <span className="absolute bottom-0 right-0 rounded-tl-md bg-black/65 px-2 py-0.5 text-[11px] leading-4 text-white">
              Foto: {openLicensePhoto.author}, {openLicensePhoto.license}
            </span>
          )}
          {showPremiumBadge && business.plan !== "free" && (
            <BusinessPlanBadge plan={business.plan} className="absolute left-3 top-3 py-2" />
          )}
          {business.hasActiveCampaign && (
            <Badge className="absolute bottom-3 left-3 gap-1 border-0 bg-primary text-primary-foreground">
              <Megaphone className="h-3.5 w-3.5" /> Campanha disponível
            </Badge>
          )}
        </div>

        <div className="flex flex-1 flex-col p-5">
          {business.category && (
            <p className="text-brand-label uppercase text-primary">
              {business.category.name}
            </p>
          )}

          <h2 className="mt-1 line-clamp-1 text-brand-card-title transition-colors group-hover:text-primary">
            {business.name}
          </h2>

          <BusinessSpecialtyChips specialties={business.specialties} />

          {business.description && (
            <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">
              {business.description}
            </p>
          )}

          {business.city && (
            <div className="mt-auto flex items-center gap-1.5 pt-4 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4 shrink-0" />

              <span className="truncate">{business.city}</span>
            </div>
          )}
        </div>
      </Link>

      <div className="absolute right-3 top-3 z-10">
        <FavoriteButton
          businessId={business.id}
          businessName={business.name}
          businessSlug={business.slug}
          iconOnly
        />
      </div>
    </article>
  );
}
