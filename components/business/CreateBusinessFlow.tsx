"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";

import BusinessForm from "@/components/business/BusinessForm";
import { FreeLimitNotice } from "@/components/business/FreeLimitNotice";
import { formatFreeBusinesses } from "@/lib/free-business-limit";
import { NEIGHBOURS } from "@/lib/neighbours";
import { TERRA } from "@/lib/terra";

type Props = {
  shouldRestoreDraft: boolean;
  preferredPlan: "featured" | "premium" | null;
  freeLimitReached: boolean;
};

export default function CreateBusinessFlow({
  shouldRestoreDraft,
  preferredPlan,
  freeLimitReached
}: Props) {
  const [currentStep, setCurrentStep] = useState(0);
  const showIntroduction = currentStep === 0;

  return (
    <>
      {showIntroduction && (
        <>
          <section className="mx-auto mb-10 max-w-3xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">
              Comércio local {TERRA.in}
            </p>

            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Dê visibilidade ao seu negócio {TERRA.in}
            </h1>

            <p className="mt-4 text-base leading-7 text-muted-foreground sm:text-lg">
              {freeLimitReached ? "Crie a página" : "Crie gratuitamente a sua página"}{" "}
              com os dados essenciais. Depois
              pode adicionar fotografias, horários, serviços e outras
              informações quando lhe for mais conveniente.
            </p>

            {NEIGHBOURS.map((neighbour) => (
              <p key={neighbour.slug} className="mt-3 text-sm text-muted-foreground">
                Também para negócios do concelho {neighbour.of}.
              </p>
            ))}

            <div className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-medium text-foreground">
              {[
                ...(freeLimitReached
                  ? []
                  : [`Até ${formatFreeBusinesses()} por conta`]),
                "Aparece nas pesquisas da Montra",
                "Atualize quando quiser"
              ].map((benefit) => (
                <span key={benefit} className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-green-600" />
                  {benefit}
                </span>
              ))}
            </div>
          </section>

        </>
      )}

      {freeLimitReached && !preferredPlan && <FreeLimitNotice />}

      <BusinessForm
        shouldRestoreDraft={shouldRestoreDraft}
        preferredPlan={preferredPlan}
        onCreationStepChange={setCurrentStep}
      />
    </>
  );
}
