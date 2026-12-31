import type { Metadata } from "next";
import { notFound } from "next/navigation";

import PageContainer from "@/components/PageContainer";
import PreviewNotice from "@/components/service-requests/PreviewNotice";
import BusinessRequest from "@/components/service-requests/BusinessRequest";
import { isServiceRequestPreviewEnabled } from "@/lib/service-request";

export const metadata: Metadata = {
  title: "Pedido de um cliente",
  robots: { index: false, follow: false }
};

/** No lançamento, cada negócio recebe o seu link por email. */
export default function Page() {
  if (!isServiceRequestPreviewEnabled()) notFound();

  return (
    <main className="min-h-[70vh] bg-brand-mint-light">
      <PreviewNotice />
      <PageContainer size="lg" className="py-6 sm:py-14">
        <BusinessRequest />
      </PageContainer>
    </main>
  );
}
