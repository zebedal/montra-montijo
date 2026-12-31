import type { Metadata } from "next";
import { notFound } from "next/navigation";

import PageContainer from "@/components/PageContainer";
import PreviewNotice from "@/components/service-requests/PreviewNotice";
import RequestTracker from "@/components/service-requests/RequestTracker";
import { getRequestBusinesses } from "@/lib/queries/request-businesses";
import { isServiceRequestPreviewEnabled } from "@/lib/service-request";

export const metadata: Metadata = {
  title: "Acompanhar o pedido",
  robots: { index: false, follow: false }
};

/** O código do pedido está depois do `#`, por isso só o browser o conhece. */
export default async function Page() {
  if (!isServiceRequestPreviewEnabled()) notFound();

  const businessesByService = await getRequestBusinesses();

  return (
    <main className="min-h-[70vh] bg-brand-mint-light">
      <PreviewNotice />
      <PageContainer size="lg" className="py-6 sm:py-14">
        <RequestTracker businessesByService={businessesByService ?? {}} />
      </PageContainer>
    </main>
  );
}
