import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import PageContainer from "@/components/PageContainer";
import PreviewNotice from "@/components/service-requests/PreviewNotice";
import RequestDemo from "@/components/service-requests/RequestDemo";
import { getBusinessesByCategory } from "@/lib/queries/business";
import {
  getRequestService,
  isServiceRequestPreviewEnabled
} from "@/lib/service-request";
import { getRequestRecipients } from "@/lib/service-request-routing";
import { createClient } from "@/lib/supabase/server";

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
  if (!service) redirect("/pedir-orcamento");

  const supabase = await createClient();
  const [businesses, owners] = await Promise.all([
    getBusinessesByCategory(service.slug),
    supabase
      .from("businesses")
      .select("user_id, plan, is_visible, category:categories!inner(slug)")
      .eq("category.slug", service.slug)
      .eq("is_visible", true)
  ]);

  if (owners.error) {
    console.error("Erro ao obter os donos dos negócios:", owners.error);
  }

  const adminUserId = process.env.ADMIN_USER_ID;
  const recipientCount =
    owners.data && adminUserId
      ? getRequestRecipients(owners.data, adminUserId).length
      : null;

  return (
    <main className="min-h-[70vh] bg-brand-cream-soft">
      <PreviewNotice />
      <PageContainer size="lg" className="py-10 sm:py-14">
        <h1 className="mb-7 text-3xl font-bold tracking-tight sm:text-4xl">
          O que acontece ao pedido
        </h1>
        <RequestDemo
          service={{
            slug: service.slug,
            label: service.label,
            example: service.example
          }}
          recipientCount={recipientCount}
          alternatives={businesses
            .flatMap(({ name, phone }) => (phone ? [{ name, phone }] : []))
            .slice(0, 5)}
        />
      </PageContainer>
    </main>
  );
}
