import { Building2, Plus } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import MyBusinessCard from "@/components/area-cliente/MyBusinessCard";
import { getMyBusinesses } from "@/lib/queries/getMyBusinesses";
import { Metadata } from "next";
import PaymentMethodUpdatedToast from "@/components/area-cliente/PaymentMethodUpdatedToast";
import PremiumCheckoutDialog from "@/components/area-cliente/PremiumCheckoutDialog";
import WelcomeMessage from "@/components/area-cliente/WelcomeMessage";
import { getCurrentUser } from "@/lib/auth/getCurrentUser";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { canStartSubscription } from "@/lib/stripe/subscription-status";
import { shouldShowWelcome } from "@/lib/welcome";
import { Routes } from "@/types";

export const metadata: Metadata = {
  title: "Os meus negócios",
  robots: {
    index: false,
    follow: false
  }
};

type Props = {
  searchParams: Promise<{ escolher_plano?: string | string[] }>;
};

export default async function ClientAreaPage({ searchParams }: Props) {
  const [businesses, admin, { escolher_plano: choosePlanFor }] =
    await Promise.all([getMyBusinesses(), requireAdmin(), searchParams]);

  if (!businesses || businesses.length === 0) {
    const showWelcome = shouldShowWelcome(await getCurrentUser());

    return (
      <div className="space-y-8">
        {showWelcome && <WelcomeMessage />}

        <div>
          <h1 className="text-3xl font-bold">Os meus negócios</h1>

          <p className="mt-2 text-muted-foreground">
            Aqui pode consultar e gerir todos os negócios associados à sua
            conta.
          </p>
        </div>

        <div className="rounded-2xl border border-dashed bg-muted/30 px-8 py-20">
          <div className="mx-auto flex max-w-xl flex-col items-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <Building2 className="h-8 w-8 text-primary-green" />
            </div>

            <h2 className="mt-6 text-xl font-bold">
              Ainda não há negócios na sua conta
            </h2>

            <p className="mt-3 text-muted-foreground">
              Quando adicionar o seu primeiro negócio, ele será apresentado
              aqui. Poderá editar as informações, gerir fotografias, horários e
              muito mais.
            </p>

            <Button
              asChild
              size="lg"
              className="mt-6 bg-brand-primary text-white hover:bg-green-700"
            >
              <Link href={Routes.CRIAR_NEGOCIO}>
                <Plus className="size-4" />
                Adicionar negócio
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PremiumCheckoutDialog />
      <PaymentMethodUpdatedToast />
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Os meus negócios</h1>

          <p className="mt-2 text-muted-foreground">
            Aqui pode consultar e gerir todos os negócios associados à sua
            conta.
          </p>
        </div>

        <Button asChild variant="outline">
          <Link href={Routes.CRIAR_NEGOCIO}>
            <Plus className="size-4" />
            Adicionar negócio
          </Link>
        </Button>
      </div>

      <div className="space-y-4">
        {businesses.map((business) => (
          <MyBusinessCard
            key={business.id}
            business={business}
            canSendTestReport={admin.authorized}
            openPlanChoice={
              business.id === choosePlanFor && canStartSubscription(business)
            }
          />
        ))}
      </div>
    </div>
  );
}
