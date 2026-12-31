import { CalendarDays, Clock, MapPin, Phone, UserRound } from "lucide-react";

import { categoryIcons } from "@/lib/category-icons";
import {
  quoteRequestTimingLabels,
  type QuoteRequestTiming
} from "@/lib/quote-request";
import {
  getRequestService,
  isRequestPhoto,
  parseRequestPhone,
  requestCallTimeLabels,
  type RequestCallTime,
  type ServiceRequestDraft
} from "@/lib/service-request";
import { getRequestTitle } from "@/lib/service-request-details";
import { cn } from "@/lib/utils";

const STRIPES = Array.from({ length: 9 }, (_, index) => index % 2 === 0);

/** O pedido como o negócio o vai ler, com o toldo dos emails da Montra. */
export default function RequestNote({
  draft,
  hiddenPhone,
  className
}: {
  draft: ServiceRequestDraft;
  /** Texto a mostrar em vez do telefone. */
  hiddenPhone?: string;
  className?: string;
}) {
  const service = getRequestService(draft.service);
  const title = getRequestTitle(draft);
  const Icon = service ? categoryIcons[service.slug] : null;
  const rows = [
    { icon: MapPin, label: "Zona", value: draft.locality },
    {
      icon: CalendarDays,
      label: "Quando",
      value: quoteRequestTimingLabels[draft.timing as QuoteRequestTiming]
    },
    { icon: UserRound, label: "Nome", value: draft.name.trim() },
    {
      icon: Phone,
      label: "Telefone",
      value: hiddenPhone ?? parseRequestPhone(draft.phone)
    },
    {
      icon: Clock,
      label: "Ligar",
      // Só depois de haver telefone: antes disso, ainda não foi perguntado.
      value: draft.phone
        ? requestCallTimeLabels[draft.callTime as RequestCallTime]
        : ""
    }
  ];

  return (
    <div
      className={cn(
        "rounded-2xl bg-white shadow-[0_18px_45px_rgba(18,60,43,0.14)]",
        className
      )}
    >
      <div aria-hidden="true" className="flex">
        {STRIPES.map((green, index) => (
          <span
            key={index}
            className={cn(
              "h-7 flex-1 rounded-b-full",
              index === 0 && "rounded-tl-2xl",
              index === 8 && "rounded-tr-2xl",
              green
                ? "bg-brand-primary"
                : "bg-white shadow-[inset_0_0_0_1px_var(--color-green-200)]"
            )}
          />
        ))}
      </div>

      <div className="p-6">
        <p className="flex min-h-7 items-center gap-2 text-sm font-semibold text-green-800">
          {Icon && <Icon className="size-4" aria-hidden="true" />}
          {service?.label ?? "O seu pedido"}
        </p>
        <p
          className={cn(
            "mt-2 line-clamp-6 font-heading text-xl font-bold leading-7 break-words whitespace-pre-line",
            title ? "text-brand-ink" : "text-brand-ink/35"
          )}
        >
          {title || "O que escrever aparece aqui."}
        </p>
        {draft.details && title !== draft.details && (
          <p className="mt-2 leading-6">{draft.details}</p>
        )}

        {isRequestPhoto(draft.photo) && (
          // eslint-disable-next-line @next/next/no-img-element -- imagem local em data:
          <img
            src={draft.photo}
            alt="Fotografia enviada com o pedido"
            className="mt-4 max-h-72 w-full rounded-xl object-cover"
          />
        )}

        <dl className="mt-5 space-y-3 border-t border-dashed border-brand-line pt-5 text-sm">
          {rows.map(({ icon: RowIcon, label, value }) => (
            <div key={label} className="flex items-center gap-3">
              <RowIcon
                className="size-4 shrink-0 text-green-700"
                aria-hidden="true"
              />
              <dt className="w-18 shrink-0 text-muted-foreground">{label}</dt>
              <dd className="min-w-0 flex-1 font-medium break-words">
                {value || (
                  <span
                    aria-label="Por preencher"
                    className="block h-2 w-24 rounded-full bg-muted"
                  />
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
