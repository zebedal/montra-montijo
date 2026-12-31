import type { Metadata } from "next";
import { notFound } from "next/navigation";

import PageContainer from "@/components/PageContainer";
import PreviewNotice from "@/components/service-requests/PreviewNotice";
import RequestTracker from "@/components/service-requests/RequestTracker";
import { isServiceRequestPreviewEnabled } from "@/lib/service-request";

export const metadata: Metadata = {
  title: "Acompanhar o pedido",
  robots: { index: false, follow: false }
};

/** No lançamento, abre-se por um link com um código difícil de adivinhar. */
export default function Page() {
  if (!isServiceRequestPreviewEnabled()) notFound();

  return (
    <main className="min-h-[70vh] bg-white">
      <PreviewNotice />
      <PageContainer size="lg" className="py-10 sm:py-14">
        <RequestTracker />
      </PageContainer>
    </main>
  );
}
