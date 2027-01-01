import Link from "next/link";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { BusinessCategorySummary, BusinessPlan } from "@/types/business";

import FavoriteButton from "./FavoriteButton";
import { Pencil } from "lucide-react";
import ShareButton from "./ShareButton";
import { BusinessSpecialtyChips } from "./BusinessSpecialtyChips";
import { BusinessPlanBadge } from "./BusinessPlanBadge";
import { BusinessTrustSignals } from "./BusinessTrustSignals";
import type { BusinessTrustSignal } from "@/lib/business-trust-signals";
import { TERRA } from "@/lib/terra";

type BusinessHeaderProps = {
  business: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    logo_url: string | null;
    plan: BusinessPlan;
    category: BusinessCategorySummary | null;
  };
  businessUrl: string;
  specialties?: { id: string; name: string; slug: string }[];
  trustSignals?: BusinessTrustSignal[];
  isBusinessOwner?: boolean;
};

export function BusinessHeader({
  business,
  businessUrl,
  specialties = [],
  trustSignals = [],
  isBusinessOwner = false
}: BusinessHeaderProps) {
  return (
    <Card
      id="visao-geral"
      tabIndex={-1}
      className="min-w-0 scroll-mt-32 overflow-hidden outline-none"
    >
      <CardContent className="min-w-0 p-6 sm:p-8">
        <div className="flex min-w-0 flex-col gap-8 md:flex-row">
          <Avatar className="h-32 w-32 shrink-0 rounded-xl">
            <AvatarImage
              src={business.logo_url ?? undefined}
              alt={business.name}
            />

            <AvatarFallback className="rounded-xl text-3xl">
              {business.name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>

          <div className="flex min-w-0 flex-1 flex-col justify-center gap-3">
            <div className="relative min-w-0">
              <div className="min-w-0 pr-24 sm:pr-28">
                <h1 className="wrap-anywhere text-3xl font-bold tracking-tight">
                  {business.name}
                </h1>

                {business.category && (
                  <p className="mt-2 text-lg text-muted-foreground">
                    {business.category.name}
                  </p>
                )}

                <BusinessSpecialtyChips
                  specialties={specialties}
                  limit={4}
                />
              </div>

              <div className="absolute right-0 top-0 flex items-center gap-2">
                {isBusinessOwner ? (
                  <Button
                    asChild
                    variant="outline"
                    size="icon"
                    className="rounded-full bg-background/90 shadow-sm backdrop-blur-sm hover:bg-background"
                  >
                    <Link
                      href={`/area-cliente/negocio/${business.id}/editar`}
                      aria-label={`Editar ${business.name}`}
                      title="Editar negócio"
                    >
                      <Pencil className="h-4 w-4" />
                    </Link>
                  </Button>
                ) : (
                  <FavoriteButton
                    businessId={business.id}
                    businessName={business.name}
                    businessSlug={business.slug}
                    iconOnly
                  />
                )}

                <ShareButton
                  title={business.name}
                  text={`Conheça ${business.name} na ${TERRA.siteName}.`}
                  url={businessUrl}
                  entityLabel="negócio"
                  iconOnly
                />
              </div>
            </div>

            {business.plan !== "free" && (
              <div>
                <BusinessPlanBadge plan={business.plan} className="px-3 py-1" />
              </div>
            )}

            {business.description && (
              <p className="max-w-3xl whitespace-pre-wrap wrap-anywhere leading-7 text-muted-foreground">
                {business.description}
              </p>
            )}

            <BusinessTrustSignals signals={trustSignals} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
