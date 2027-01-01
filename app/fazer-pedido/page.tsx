import type { Metadata } from "next";
import { notFound } from "next/navigation";

import FirstStepOnly from "@/components/service-requests/FirstStepOnly";
import PreviewNotice from "@/components/service-requests/PreviewNotice";
import RequestExplainer from "@/components/service-requests/RequestExplainer";
import RequestForm from "@/components/service-requests/RequestFormLoader";
import { getRequestBusinesses } from "@/lib/queries/request-businesses";
import {
  areServiceRequestsEnabled,
  isServiceRequestTest
} from "@/lib/service-request";
import { TERRA } from "@/lib/terra";

export const dynamic = "force-dynamic";

const title = `Precisa de um serviço ${TERRA.in}? Faça um pedido`;
const description =
  `Precisa de um canalizador, eletricista ou pintor ${TERRA.in}? Diga-nos do que precisa e enviamos o pedido a negócios do concelho, que falam consigo. É grátis e sem criar conta.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/fazer-pedido" },
  openGraph: {
    title,
    description,
    url: "/fazer-pedido",
    type: "website",
    locale: "pt_PT",
    siteName: TERRA.siteName,
    images: ["/images/default-og-image.jpg"]
  }
};

export default async function ServiceRequestPage() {
  if (!areServiceRequestsEnabled()) notFound();

  const businessesByService = await getRequestBusinesses();

  return (
    <main className="min-h-[70vh] bg-brand-mint-light">
      <PreviewNotice />
      <RequestForm
        businessesByService={businessesByService ?? {}}
        isTest={isServiceRequestTest()}
      />
      <FirstStepOnly>
        <RequestExplainer />
      </FirstStepOnly>
    </main>
  );
}
