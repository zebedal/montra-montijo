import Link from "next/link";
import { CalendarDays, ChevronRight, MapPin } from "lucide-react";

import type { ReceivedRequest } from "@/lib/queries/service-requests";
import {
  quoteRequestTimingLabels,
  type QuoteRequestTiming
} from "@/lib/quote-request";
import { getRequestService } from "@/lib/service-request";
import { getRequestTitle } from "@/lib/service-request-details";
import { cn } from "@/lib/utils";

const DATE = new Intl.DateTimeFormat("pt-PT", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Lisbon"
});

/** Todos os pedidos de serviço que chegaram aos negócios desta conta. */
export default function ReceivedRequests({
  requests
}: {
  requests: ReceivedRequest[];
}) {
  if (requests.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed p-6 leading-7">
        Ainda não recebeu pedidos de serviço. Quando chegar um, aparece aqui.
      </p>
    );
  }
  // Com um só negócio, repetir o nome em cada pedido não ajuda.
  const showsBusiness =
    new Set(requests.map(({ businessName }) => businessName)).size > 1;

  return (
    <ul className="divide-y rounded-2xl border bg-white">
      {requests.map(({ id, businessName, createdAt, request, status }) => (
        <li key={id}>
          <Link
            href={`/fazer-pedido/negocio?pedido=${id}`}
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
                <span className="text-muted-foreground">
                  {DATE.format(new Date(createdAt))}
                </span>
              </span>
              <span className="mt-2 line-clamp-2 block text-lg leading-7 font-semibold break-words">
                {getRequestTitle(request)}
              </span>
              <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                {showsBusiness && (
                  <span className="font-medium text-foreground">
                    {businessName}
                  </span>
                )}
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
