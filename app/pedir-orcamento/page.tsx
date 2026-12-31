import type { Metadata } from "next";
import { notFound } from "next/navigation";

import PageContainer from "@/components/PageContainer";
import FirstStepOnly from "@/components/service-requests/FirstStepOnly";
import PreviewNotice from "@/components/service-requests/PreviewNotice";
import RequestExplainer from "@/components/service-requests/RequestExplainer";
import RequestForm from "@/components/service-requests/RequestFormLoader";
import {
  isServiceRequestPreviewEnabled,
  REQUEST_SERVICES
} from "@/lib/service-request";
import { createClient } from "@/lib/supabase/server";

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

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("slug, businesses(id)")
    .in("slug", REQUEST_SERVICES.flatMap((service) => service.categories))
    .eq("businesses.is_visible", true);

  if (error) {
    console.error("Erro ao contar negócios para os pedidos:", error);
  }

  // Sem resposta da base de dados, não se afirma que não há negócios.
  const businessCounts = Object.fromEntries(
    REQUEST_SERVICES.map(({ slug, categories }) => [
      slug,
      data
        ? data
            .filter((category) => categories.includes(category.slug))
            .reduce((total, { businesses }) => total + businesses.length, 0)
        : 1
    ])
  );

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
              Escreva o pedido uma vez. Quem puder ajudar fala consigo.
            </p>
          </div>
        </FirstStepOnly>
        <RequestForm businessCounts={businessCounts} />
      </PageContainer>
      <FirstStepOnly>
        <RequestExplainer />
      </FirstStepOnly>
    </main>
  );
}
