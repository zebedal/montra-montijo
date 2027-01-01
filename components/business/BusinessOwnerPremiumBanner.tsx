"use client";

import { useState } from "react";

import { ArrowRight, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import SubscriptionDialog from "@/components/area-cliente/SubscriptionDialog";
import { describeActivity } from "@/lib/monthly-report";
import { PublicBusinessDetails } from "@/types/business";

type Props = {
  business: PublicBusinessDetails;
  /** Visitas e contactos dos últimos 30 dias. */
  activity: { pageViews: number; interactions: number };
};

export default function BusinessOwnerPremiumBanner({ business, activity }: Props) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-primary/20 bg-primary/5">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>

            <div>
              <p className="font-semibold">Quer chegar a mais pessoas?</p>

              <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
                A sua página teve{" "}
                {describeActivity(activity.pageViews, activity.interactions)}{" "}
                nos últimos 30 dias. Com o Plano Destaque, aparece antes das
                páginas gratuitas nas listagens e vê como os clientes o
                contactam. Custa 4,99&nbsp;€ por mês, sem fidelização.
              </p>
            </div>
          </div>

          <Button
            type="button"
            className="shrink-0"
            onClick={() => setIsDialogOpen(true)}
            variant="highlight"
            size="lg"
          >
            Conhecer o Plano Destaque
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>

      <SubscriptionDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        business={business}
      />
    </>
  );
}
