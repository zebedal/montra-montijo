import type { Metadata } from "next";
import CreateBusinessFlow from "@/components/business/CreateBusinessFlow";
import { parsePaidBusinessPlan } from "@/lib/business-plan";
import { shouldWarnAboutFreeLimit } from "@/lib/queries/isFreeLimitReached";
import { createClient } from "@/lib/supabase/server";
import { TERRA } from "@/lib/terra";

export const metadata: Metadata = {
  title: `Divulgue o seu negócio ${TERRA.in}, grátis`,

  description:
    `Crie gratuitamente a página do seu negócio ou serviço na ${TERRA.siteName} e ganhe visibilidade junto de clientes locais.`,

  alternates: {
    canonical: "/criar-negocio"
  },

  openGraph: {
    title: `Divulgue o seu negócio ${TERRA.in}, grátis`,
    description:
      `Crie gratuitamente a página do seu negócio ou serviço e aumente a sua visibilidade ${TERRA.in}.`,
    url: "/criar-negocio",
    type: "website",
    locale: "pt_PT",
    siteName: TERRA.siteName
  },

  twitter: {
    card: "summary_large_image",
    title: `Divulgue o seu negócio ${TERRA.in}, grátis`,
    description:
      `Crie a página do seu negócio ou serviço e dê-lhe mais visibilidade ${TERRA.in}.`
  },

  robots: {
    index: true,
    follow: true
  }
};

type Props = {
  searchParams: Promise<{
    restoreDraft?: string;
    plan?: string;
  }>;
};

export default async function CriarNegocioPage({ searchParams }: Props) {
  const { restoreDraft, plan } = await searchParams;
  const preferredPlan = parsePaidBusinessPlan(plan);
  const freeLimitReached = await shouldWarnAboutFreeLimit(await createClient());

  return (
    <main className="min-h-screen bg-background px-4 py-10">
      <CreateBusinessFlow
        shouldRestoreDraft={restoreDraft === "true"}
        preferredPlan={preferredPlan}
        freeLimitReached={freeLimitReached}
      />
    </main>
  );
}
