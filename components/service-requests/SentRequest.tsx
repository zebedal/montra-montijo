"use client";

import dynamic from "next/dynamic";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import RequestNote from "@/components/service-requests/RequestNote";
import { readRequest } from "@/components/service-requests/draft-storage";

function SentRequestNote() {
  const request = readRequest("sent");

  return request ? (
    <RequestNote
      draft={request}
      hiddenPhone={
        request.contactMode === "choose" ? "Só para quem escolher" : undefined
      }
    />
  ) : (
    <div className="rounded-2xl bg-white p-6">
      <p className="font-semibold">Este pedido já não está neste browser.</p>
      <Button asChild variant="primary" className="mt-4 h-12 px-6 text-base">
        <Link href="/fazer-pedido">Fazer um pedido</Link>
      </Button>
    </div>
  );
}

export default dynamic(() => Promise.resolve(SentRequestNote), {
  ssr: false,
  loading: () => <Skeleton className="h-80 w-full rounded-2xl" />
});
