import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { NearbyExplorer } from "@/components/nearby/NearbyExplorer";
import PageContainer from "@/components/PageContainer";
import { isNearbyMapEnabled } from "@/lib/feature-flags";
import { getNearbyBusinesses } from "@/lib/queries/getNearbyBusinesses";

export const metadata: Metadata = {
  title: "Negócios perto de mim no Montijo",
  description:
    "Veja no mapa os negócios do Montijo mais perto de si, por categoria e por distância.",
  alternates: { canonical: "/perto-de-mim" },
  // Em teste: retirar no lançamento e juntar a página ao sitemap.
  robots: { index: false, follow: false }
};

export default async function NearbyPage() {
  if (!isNearbyMapEnabled()) notFound();

  const businesses = await getNearbyBusinesses();

  return (
    <main className="min-h-[70vh] bg-brand-cream">
      <PageContainer className="py-5 sm:py-8">
        <h1 className="text-2xl font-bold tracking-tight text-brand-ink sm:text-4xl">
          Negócios perto de mim
        </h1>

        {businesses?.length ? (
          <NearbyExplorer businesses={businesses} />
        ) : (
          <p className="mt-6 rounded-2xl border border-dashed bg-white px-6 py-12 text-center text-muted-foreground">
            Não foi possível carregar o mapa. Tente novamente dentro de
            momentos.
          </p>
        )}
      </PageContainer>
    </main>
  );
}
