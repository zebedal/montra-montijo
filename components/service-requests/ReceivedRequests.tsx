"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { CalendarDays, ChevronRight, MapPin } from "lucide-react";

import {
  readRequest,
  readTestBusiness
} from "@/components/service-requests/draft-storage";
import {
  RECEIVED_EXAMPLES,
  type ReceivedExample
} from "@/components/service-requests/example-requests";
import { Skeleton } from "@/components/ui/skeleton";
import {
  quoteRequestTimingLabels,
  type QuoteRequestTiming
} from "@/lib/quote-request";
import { getRequestService } from "@/lib/service-request";
import { getRequestTitle } from "@/lib/service-request-details";
import { getReviewReasons } from "@/lib/service-request-filter";
import { getReceivedStatus } from "@/lib/service-request-tracking";
import { cn } from "@/lib/utils";

function readRequests(): ReceivedExample[] {
  const sent = readRequest("sent");
  // Um pedido retido ainda não chegou aos negócios.
  return sent && getReviewReasons(sent).length === 0
    ? [
        {
          id: "",
          received: "Agora (o pedido que fez)",
          request: sent,
          isClosed: Boolean(readRequest("closed"))
        },
        ...RECEIVED_EXAMPLES
      ]
    : RECEIVED_EXAMPLES;
}

/** Todos os pedidos de serviço que chegaram aos negócios desta conta. */
function ReceivedRequests() {
  const [requests] = useState(() =>
    readRequests().map((item) => ({
      ...item,
      status: getReceivedStatus(
        item.request.contactMode,
        readTestBusiness(item.id),
        item.isClosed
      )
    }))
  );

  return (
    <ul className="divide-y rounded-2xl border bg-white">
      {requests.map(({ id, received, request, status }) => (
        <li key={id || "sent"}>
          <Link
            href={`/fazer-pedido/negocio?origem=conta${id && `&pedido=${id}`}`}
            className="flex items-center gap-3 p-4 outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-green-600/30 sm:p-5"
          >
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span
                  className={cn(
                    "rounded-full px-3 py-1 font-semibold",
                    status.needsAnswer
                      ? "bg-brand-primary text-white"
                      : "bg-muted text-brand-ink/75"
                  )}
                >
                  {status.label}
                </span>
                <span className="text-muted-foreground">{received}</span>
              </span>
              <span className="mt-2 line-clamp-2 block text-lg leading-7 font-semibold break-words">
                {getRequestTitle(request)}
              </span>
              <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span>{getRequestService(request.service)?.label}</span>
                <span className="flex items-center gap-1.5">
                  <MapPin className="size-4" aria-hidden="true" />
                  {request.locality}
                </span>
                <span className="flex items-center gap-1.5">
                  <CalendarDays className="size-4" aria-hidden="true" />
                  {
                    quoteRequestTimingLabels[
                      request.timing as QuoteRequestTiming
                    ]
                  }
                </span>
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default dynamic(() => Promise.resolve(ReceivedRequests), {
  ssr: false,
  loading: () => <Skeleton className="h-96 w-full rounded-2xl" />
});
