"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";

// O rascunho está no browser: criar o formulário só aí evita que o texto salte.
const RequestForm = dynamic(
  () => import("@/components/service-requests/RequestForm"),
  {
    ssr: false,
    loading: () => (
      <div className="max-w-2xl space-y-6" aria-hidden="true">
        <Skeleton className="h-2 w-full" />
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-14 w-40" />
      </div>
    )
  }
);

export default RequestForm;
