import type { Metadata } from "next";
import { notFound } from "next/navigation";

import PageContainer from "@/components/PageContainer";
import FirstStepOnly from "@/components/service-requests/FirstStepOnly";
import PreviewNotice from "@/components/service-requests/PreviewNotice";
import RequestExplainer from "@/components/service-requests/RequestExplainer";
import RequestForm from "@/components/service-requests/RequestFormLoader";
import { getRequestBusinesses } from "@/lib/queries/request-businesses";
import { isServiceRequestPreviewEnabled } from "@/lib/service-request";

export const dynamic = "force-dynamic";

const title = "Pedir orçamento a negócios do Montijo";
const description =
  "Precisa de um canalizador, eletricista ou pintor no Montijo? Escreva o pedido uma vez e receba o contacto de negócios do concelho. É grátis e sem criar conta.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/pedir-orcamento" },
  openGraph: {
    title,
    description,
    url: "/pedir-orcamento",
    type: "website",
    locale: "pt_PT",
    siteName: "Montra Montijo",
    images: ["/images/default-og-image.jpg"]
  }
};

export default async function ServiceRequestPage() {
  if (!isServiceRequestPreviewEnabled()) notFound();

  const businessesByService = await getRequestBusinesses();

  return (
    <main className="min-h-[70vh] bg-white">
      <PreviewNotice />
      <PageContainer size="lg" className="py-8 sm:py-14">
        <FirstStepOnly>
          <div className="mb-9 max-w-3xl">
            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
              Peça orçamento a negócios do Montijo
            </h1>
            <p className="mt-3 text-lg text-brand-ink/75">
              Um pedido, até quatro negócios, e sabe sempre em que ponto está.
            </p>
          </div>
        </FirstStepOnly>
        <RequestForm businessesByService={businessesByService ?? {}} />
      </PageContainer>
      <FirstStepOnly>
        <RequestExplainer />
      </FirstStepOnly>
    </main>
  );
}
