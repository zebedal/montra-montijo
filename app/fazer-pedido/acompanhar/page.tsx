import type { Metadata } from "next";
import { notFound } from "next/navigation";

import PageContainer from "@/components/PageContainer";
import PreviewNotice from "@/components/service-requests/PreviewNotice";
import RequestTracker from "@/components/service-requests/RequestTracker";
import { getRequestBusinesses } from "@/lib/queries/request-businesses";
import {
  getRequestService,
  isServiceRequestPreviewEnabled
} from "@/lib/service-request";

export const metadata: Metadata = {
  title: "Acompanhar o pedido",
  robots: { index: false, follow: false }
};

type Props = {
  searchParams: Promise<{ servico?: string | string[] }>;
};

/** No lançamento, abre-se por um link com um código difícil de adivinhar. */
export default async function Page({ searchParams }: Props) {
  if (!isServiceRequestPreviewEnabled()) notFound();

  const { servico } = await searchParams;
  const service = getRequestService(
    typeof servico === "string" ? servico : null
  );
  const businesses = service
    ? ((await getRequestBusinesses([service]))?.[service.slug] ?? [])
    : [];

  return (
    <main className="min-h-[70vh] bg-brand-mint-light">
      <PreviewNotice />
      <PageContainer size="lg" className="py-6 sm:py-14">
        <RequestTracker
          businesses={businesses.filter(({ phone }) => phone).slice(0, 5)}
        />
      </PageContainer>
    </main>
  );
}
