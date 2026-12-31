import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { RequestService } from "@/lib/service-request";

export default function CategoryRequestBanner({
  service
}: {
  service: RequestService;
}) {
  return (
    <aside className="border-b border-brand-line bg-brand-sand">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <p className="font-heading text-lg font-bold text-brand-ink">
            Prefere que falem consigo?
          </p>
          <p className="mt-1 text-brand-ink/75">
            Escreva o pedido uma vez, em vez de contactar um a um.
          </p>
        </div>
        <Button
          asChild
          variant="primary"
          className="h-12 px-6 text-base font-semibold"
        >
          <Link href={`/pedir-orcamento?servico=${service.slug}`}>
            Fazer um pedido
            <ArrowRight />
          </Link>
        </Button>
      </div>
    </aside>
  );
}
