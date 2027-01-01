"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import SubscriptionDialog from "@/components/area-cliente/SubscriptionDialog";
import { BusinessPlanBadge } from "@/components/business/BusinessPlanBadge";
import { Button } from "@/components/ui/button";
import {
  canStartSubscription,
  canUpgradeToPremium
} from "@/lib/stripe/subscription-status";
import type { SubscriptionBusiness } from "@/types/business";

type Props = {
  businesses: SubscriptionBusiness[];
};

/** Leva cada negócio à ativação do Premium, sem sair da página. */
export function PremiumUpgradeOptions({ businesses }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = businesses.find((business) => business.id === selectedId);

  if (businesses.length === 0) {
    return (
      <div className="mt-7">
        <p className="mb-4 text-sm font-medium">
          Ainda não tem nenhum negócio na sua conta.
        </p>
        <Button asChild>
          <Link href="/criar-negocio?plan=premium">
            Criar página com Premium
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto mt-7 max-w-lg">
      <p className="text-sm font-medium">
        {businesses.length === 1
          ? "Ative o Premium no seu negócio:"
          : "Escolha o negócio que quer promover:"}
      </p>

      <ul className="mt-3 space-y-3 text-left">
        {businesses.map((business) => {
          const canActivate =
            canStartSubscription(business) || canUpgradeToPremium(business);

          return (
            <li
              key={business.id}
              className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="min-w-0 break-words font-medium">
                  {business.name}
                </span>
                <BusinessPlanBadge plan={business.plan} showFree />
              </div>
              <Button
                type="button"
                variant={canActivate ? "default" : "outline"}
                className="shrink-0"
                aria-label={`${canActivate ? "Ativar Premium" : "Ver plano"}: ${business.name}`}
                onClick={() => setSelectedId(business.id)}
              >
                {canActivate ? "Ativar Premium" : "Ver plano"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </li>
          );
        })}
      </ul>

      {selected && (
        <SubscriptionDialog
          open
          onOpenChange={(open) => {
            if (!open) setSelectedId(null);
          }}
          business={selected}
        />
      )}
    </div>
  );
}
