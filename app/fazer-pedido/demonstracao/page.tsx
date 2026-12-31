import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import PageContainer from "@/components/PageContainer";
import PreviewNotice from "@/components/service-requests/PreviewNotice";
import RequestDemo from "@/components/service-requests/RequestDemo";
import { getRequestBusinesses } from "@/lib/queries/request-businesses";
import {
  getRequestService,
  isServiceRequestPreviewEnabled
} from "@/lib/service-request";

export const metadata: Metadata = {
  title: "O que acontece ao pedido",
  robots: { index: false, follow: false }
};

type Props = {
  searchParams: Promise<{ servico?: string | string[] }>;
};

/** Só para a versão de teste: mostra o que hoje ainda não é enviado. */
export default async function ServiceRequestDemoPage({ searchParams }: Props) {
  if (!isServiceRequestPreviewEnabled()) notFound();

  const { servico } = await searchParams;
  const service = getRequestService(
    typeof servico === "string" ? servico : null
  );
  if (!service) redirect("/fazer-pedido");

  const businesses =
    (await getRequestBusinesses([service]))?.[service.slug] ?? [];

  return (
    <main className="min-h-[70vh] bg-brand-mint-light">
      <PreviewNotice />
      <PageContainer size="lg" className="py-6 sm:py-14">
        <h1 className="mb-7 text-3xl font-bold tracking-tight sm:text-4xl">
          O que acontece ao pedido
        </h1>
        <RequestDemo
          service={service}
          alternatives={businesses
            .flatMap(({ name, phone }) => (phone ? [{ name, phone }] : []))
            .slice(0, 5)}
        />
      </PageContainer>
    </main>
  );
}
