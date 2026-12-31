"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";

import PageContainer from "@/components/PageContainer";
import RequestHero, {
  getHeroVariant
} from "@/components/service-requests/RequestHero";
import { Skeleton } from "@/components/ui/skeleton";

/** Já traz o título, para o Google e para a página não saltar. */
function RequestFormFallback() {
  const searchParams = useSearchParams();

  return Number(searchParams.get("passo")) > 1 ? (
    <PageContainer size="lg" className="py-6 sm:py-12">
      <Skeleton className="h-112 max-w-2xl rounded-3xl" />
    </PageContainer>
  ) : (
    <RequestHero
      variant={getHeroVariant(searchParams.get("topo"))}
      field={<div className="h-44 rounded-2xl bg-white" />}
      aside={null}
    >
      <Skeleton className="h-64 w-full rounded-2xl" />
    </RequestHero>
  );
}

// O rascunho está no browser: criar o formulário só aí evita que o texto salte.
const RequestForm = dynamic(
  () => import("@/components/service-requests/RequestForm"),
  { ssr: false, loading: RequestFormFallback }
);

export default RequestForm;
