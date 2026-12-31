import { Check } from "lucide-react";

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
import { formatDetails, getRequestTitle } from "@/lib/service-request-details";
import { cn } from "@/lib/utils";

const STATUS_LABELS = {
  sent: "Enviado",
  seen: "Visto",
  answered: "Respondido",
  resolved: "Resolvido"
} as const;

export type RequestStatus = keyof typeof STATUS_LABELS;

const LONG_TITLE = 90;

function Slot({
  label,
  value,
  className
}: {
  label: string;
  value?: string | null;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="text-sm text-brand-ink/75">{label}</dt>
      <dd className="mt-0.5 min-h-7 font-heading text-lg leading-7 font-bold break-words">
        {value ? (
          <span className="block motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in motion-safe:slide-in-from-bottom-1">
            {value}
          </span>
        ) : (
          <>
            <span className="sr-only">Por preencher</span>
            <span
              aria-hidden="true"
              className="mt-3 block w-4/5 border-b-2 border-dashed border-green-200"
            />
          </>
        )}
      </dd>
    </div>
  );
}

function StatusPath({
  status,
  isChoosing
}: {
  status: RequestStatus;
  isChoosing: boolean;
}) {
  // Quando a pessoa escolhe com quem fala, não se conta quem viu.
  const steps = (Object.keys(STATUS_LABELS) as RequestStatus[]).filter(
    (step) => !isChoosing || step !== "seen"
  );
  const current = steps.indexOf(status);

  return (
    <ol className="flex px-3 py-5" aria-label="Estado do pedido">
      {steps.map((step, index) => (
        <li
          key={step}
          aria-current={index === current ? "step" : undefined}
          className="relative flex-1 text-center text-[13px] leading-5"
        >
          {index > 0 && (
            <span
              aria-hidden="true"
              className={cn(
                "absolute top-3 right-1/2 h-1 w-full",
                index <= current ? "bg-brand-primary" : "bg-green-100"
              )}
            />
          )}
          <span
            aria-hidden="true"
            className={cn(
              "relative z-10 mx-auto flex size-7 items-center justify-center rounded-full",
              index < current && "bg-brand-primary text-white",
              index === current &&
                "bg-brand-gold text-brand-ink ring-4 ring-brand-gold/30",
              index > current && "border-2 border-green-200 bg-white"
            )}
          >
            {index <= current && <Check className="size-4" strokeWidth={3} />}
          </span>
          <span
            className={cn(
              "mt-2 block",
              index === current && "font-bold",
              index > current && "text-brand-ink/70"
            )}
          >
            {STATUS_LABELS[step]}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** O pedido como o negócio o vai ler: uma ficha de um ficheiro. */
export default function RequestCard({
  draft,
  hiddenPhone,
  status,
  className
}: {
  draft: ServiceRequestDraft;
  /** Texto a mostrar em vez do telefone. */
  hiddenPhone?: string;
  /** Sem estado, não mostra o percurso do pedido. */
  status?: RequestStatus;
  className?: string;
}) {
  const service = getRequestService(draft.service);
  const Icon = service ? categoryIcons[service.slug] : null;
  const title = getRequestTitle(draft);
  const details = draft.details ? formatDetails(draft.details) : "";
  // Só depois de haver telefone: antes disso, a hora ainda não foi perguntada.
  const callTime =
    draft.phone && requestCallTimeLabels[draft.callTime as RequestCallTime];

  return (
    <article
      className={cn(
        "relative text-brand-ink drop-shadow-[0_16px_28px_rgba(18,60,43,0.16)]",
        className
      )}
    >
      <div
        aria-hidden="true"
        className="absolute top-0 right-6 h-20 w-24 rounded-t-xl bg-brand-gold"
      />
      <div
        aria-hidden="true"
        className="absolute top-2 right-16 h-20 w-24 rounded-t-xl bg-green-300"
      />
      <div className="relative flex pt-3 pr-24 text-brand-primary">
        <div className="flex min-h-16 min-w-0 items-center gap-3 rounded-tl-2xl bg-current py-2 pr-1 pl-5">
          {Icon && (
            <Icon
              className="size-9 shrink-0 text-white"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          )}
          <span className="min-w-0 font-heading text-lg leading-6 font-bold text-white">
            {service?.label ?? "O seu pedido"}
          </span>
        </div>
        <svg
          aria-hidden="true"
          viewBox="0 0 32 64"
          preserveAspectRatio="none"
          className="-ml-px w-8 shrink-0 self-stretch"
        >
          <path
            d="M0 0h4c7 0 10 4 12 11l12 45c1 5 3 8 4 8H0z"
            fill="currentColor"
          />
        </svg>
      </div>

      <div className="relative overflow-hidden rounded-tr-2xl rounded-b-2xl bg-white">
        <div aria-hidden="true" className="h-2.5 bg-brand-primary" />
        <div className="p-5 pb-6">
          <p
            className={cn(
              "font-heading font-bold break-words whitespace-pre-line",
              title.length > LONG_TITLE
                ? "text-lg leading-7"
                : "text-2xl leading-8 tracking-tight",
              !title && "text-brand-ink/60"
            )}
          >
            {title || "O que escrever aparece aqui."}
          </p>
          {details && details !== title && (
            <p className="mt-2 leading-6">{details}</p>
          )}
          {isRequestPhoto(draft.photo) && (
            // eslint-disable-next-line @next/next/no-img-element -- imagem local em data:
            <img
              src={draft.photo}
              alt="Fotografia enviada com o pedido"
              className="mt-4 max-h-72 w-full rounded-xl object-cover"
            />
          )}
          <dl className="mt-5 grid grid-cols-2 gap-x-5">
            <Slot
              label="Onde"
              value={draft.locality}
              className="border-r pr-3"
            />
            <Slot
              label="Quando"
              value={
                quoteRequestTimingLabels[draft.timing as QuoteRequestTiming]
              }
            />
          </dl>
        </div>

        <dl className="grid grid-cols-2 gap-x-5 bg-brand-mint px-5 py-4">
          <Slot label="Falar com" value={draft.name.trim()} />
          <Slot
            label={
              callTime
                ? `Ligar ${callTime.toLocaleLowerCase("pt-PT")}`
                : "Telefone"
            }
            value={hiddenPhone ?? parseRequestPhone(draft.phone)}
          />
        </dl>

        {status && (
          <StatusPath
            status={status}
            isChoosing={draft.contactMode === "choose"}
          />
        )}
      </div>
    </article>
  );
}
