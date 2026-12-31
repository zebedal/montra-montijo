import type { Metadata } from "next";
import { redirect } from "next/navigation";

import InvoicingCheck from "@/components/admin/InvoicingCheck";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { isInvoicingEnabled } from "@/lib/invoicexpress/client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Faturação",
  robots: { index: false, follow: false }
};

export default async function InvoicingAdminPage() {
  const admin = await requireAdmin();
  if (!admin.authorized) redirect("/area-cliente");

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">Faturação</h1>
      <p className="mt-2 text-muted-foreground">
        A emissão automática está{" "}
        <strong>{isInvoicingEnabled() ? "ligada" : "desligada"}</strong>.
      </p>
      <p className="mt-4 text-muted-foreground">
        O teste cria um rascunho de 4,99 € no InvoiceXpress e apaga-o logo a
        seguir. Não emite nenhuma fatura.
      </p>
      <InvoicingCheck />
    </main>
  );
}
