"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Send } from "lucide-react";
import { toast } from "sonner";

import ClosedService from "@/components/service-requests/ClosedService";
import PhotoField from "@/components/service-requests/PhotoField";
import RecipientPicker from "@/components/service-requests/RecipientPicker";
import RequestNote from "@/components/service-requests/RequestNote";
import {
  clearRequest,
  readRecipients,
  readRequest,
  saveRecipients,
  saveRequest
} from "@/components/service-requests/draft-storage";
import { Button } from "@/components/ui/button";
import { BUSINESS_LOCALITIES } from "@/lib/business-localities";
import { categoryIcons } from "@/lib/category-icons";
import {
  QUOTE_REQUEST_TIMINGS,
  quoteRequestTimingLabels
} from "@/lib/quote-request";
import {
  EMPTY_SERVICE_REQUEST,
  getAllowedStep,
  getRequestService,
  getStepErrors,
  isHealthRequest,
  OTHER_REQUEST_SERVICE,
  POPULAR_REQUEST_SERVICES,
  REQUEST_CALL_TIMES,
  requestCallTimeLabels,
  REQUEST_SERVICE_GROUPS,
  REQUEST_SERVICES,
  suggestServices,
  type RequestService,
  type ServiceRequestDraft,
  type ServiceRequestErrors
} from "@/lib/service-request";
import {
  EXAMPLE_REQUEST_BUSINESSES,
  getRecipientOptions,
  isServiceOpen,
  resolveRecipientIds,
  type RequestBusinessOption
} from "@/lib/service-request-routing";
import { cn } from "@/lib/utils";

const FIELD_CLASS =
  "w-full rounded-2xl border border-brand-ink/20 bg-white px-4 text-lg outline-none transition placeholder:text-muted-foreground focus-visible:border-green-600 focus-visible:ring-3 focus-visible:ring-green-600/25 aria-invalid:border-destructive";

const TITLES = [
  "De que precisa?",
  "Onde e para quando?",
  "Como lhe podem responder?"
];

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} role="alert" className="mt-2 text-sm font-medium text-destructive">
      {message}
    </p>
  ) : null;
}

function Choices({
  legend,
  name,
  options,
  value,
  error,
  onChange
}: {
  legend: string;
  name: string;
  options: { value: string; label: string }[];
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="font-semibold">{legend}</legend>
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-12 cursor-pointer items-center gap-2 rounded-full border border-brand-ink/20 bg-white px-5 text-base font-medium transition-colors hover:border-green-500 has-checked:border-green-700 has-checked:bg-green-700 has-checked:text-white has-focus-visible:ring-3 has-focus-visible:ring-green-600/30"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {value === option.value && (
              <Check className="size-4" aria-hidden="true" />
            )}
            {option.label}
          </label>
        ))}
      </div>
      <FieldError id={`${name}-error`} message={error} />
    </fieldset>
  );
}

type Props = {
  /** Negócios visíveis por tipo de serviço. */
  businessesByService: Record<string, RequestBusinessOption[]>;
};

export default function RequestForm({ businessesByService }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [draft, setDraft] = useState<ServiceRequestDraft>(() => {
    const stored = readRequest("draft") ?? EMPTY_SERVICE_REQUEST;
    const linked = getRequestService(searchParams.get("servico"));
    return linked ? { ...stored, service: linked.slug } : stored;
  });
  // Depois de a pessoa escolher, o texto deixa de mudar o serviço.
  const [chosen, setChosen] = useState(
    () =>
      Boolean(draft.service) &&
      suggestServices(draft.description)[0]?.slug !== draft.service
  );
  const [showAll, setShowAll] = useState(false);
  const [errors, setErrors] = useState<ServiceRequestErrors>({});

  const [chosenRecipients, setChosenRecipients] = useState(readRecipients);
  const [recipientsError, setRecipientsError] = useState("");
  // Só na versão de teste: deixa experimentar serviços que ainda não abriram.
  const [usesExamples, setUsesExamples] = useState(() =>
    Boolean(readRecipients()?.some((id) => id.startsWith("exemplo-")))
  );

  const service = getRequestService(draft.service);
  const businesses = service ? (businessesByService[service.slug] ?? []) : [];
  const isClosed = Boolean(
    service && !usesExamples && !isServiceOpen(businesses)
  );
  const step = isClosed
    ? 1
    : getAllowedStep(Number(searchParams.get("passo")), draft);
  const recipientOptions = getRecipientOptions(
    usesExamples && !isServiceOpen(businesses)
      ? EXAMPLE_REQUEST_BUSINESSES
      : businesses,
    draft.locality
  );
  const recipientIds = resolveRecipientIds(recipientOptions, chosenRecipients);
  const suggestions = suggestServices(draft.description);
  // "Outro serviço" fica sempre à vista, para ninguém desistir do pedido.
  const visibleServices = [
    ...new Set([
      ...(suggestions.length > 0 ? suggestions : POPULAR_REQUEST_SERVICES),
      ...(service ? [service] : []),
      OTHER_REQUEST_SERVICE
    ])
  ];
  useEffect(() => {
    saveRequest("draft", draft);
  }, [draft]);

  const previousStep = useRef(step);
  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    window.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  function update(changes: Partial<ServiceRequestDraft>) {
    setDraft((current) => ({ ...current, ...changes }));
    setErrors((current) => {
      const next = { ...current };
      (Object.keys(changes) as (keyof ServiceRequestDraft)[]).forEach(
        (key) => delete next[key]
      );
      return next;
    });
  }

  function chooseRecipients(ids: string[] | null) {
    setChosenRecipients(ids);
    saveRecipients(ids);
    setRecipientsError("");
  }

  function tryExamples() {
    chooseRecipients(
      EXAMPLE_REQUEST_BUSINESSES.slice(0, 4).map(({ id }) => id)
    );
    setUsesExamples(true);
  }

  function updateDescription(description: string) {
    update(
      chosen
        ? { description }
        : { description, service: suggestServices(description)[0]?.slug ?? "" }
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const stepErrors = getStepErrors(step, draft);
    setErrors(stepErrors);

    const firstError = Object.keys(stepErrors)[0];
    if (firstError) {
      form
        .querySelector<HTMLElement>(`[name="${firstError}"]`)
        ?.focus();
      return;
    }

    if (step < 3) {
      window.history.pushState(null, "", `/pedir-orcamento?passo=${step + 1}`);
      return;
    }

    if (recipientIds.length === 0) {
      setRecipientsError("Escolha pelo menos um negócio.");
      form.querySelector<HTMLElement>('[name="recipients"]')?.focus();
      return;
    }

    // Protótipo: o pedido fica só neste browser. Nada é gravado nem enviado.
    if (!saveRequest("sent", draft)) {
      toast.error("O browser não deixou guardar o pedido. Tente noutra janela.");
      return;
    }
    clearRequest("draft");
    clearRequest("closed");
    saveRecipients(null);
    router.push(`/pedir-orcamento/enviado?servico=${draft.service}`);
  }

  function renderService(option: RequestService) {
    const Icon = categoryIcons[option.slug];
    return (
      <label
        key={option.slug}
        className="flex min-h-12 cursor-pointer items-center gap-2 rounded-full border border-brand-ink/20 bg-white px-4 text-base font-medium transition-colors hover:border-green-500 has-checked:border-green-700 has-checked:bg-green-700 has-checked:text-white has-focus-visible:ring-3 has-focus-visible:ring-green-600/30"
      >
        <input
          type="radio"
          name="service"
          value={option.slug}
          checked={draft.service === option.slug}
          onChange={() => {
            setChosen(true);
            update({ service: option.slug });
            if (!usesExamples) chooseRecipients(null);
          }}
          className="sr-only"
        />
        {Icon && <Icon className="size-4" aria-hidden="true" />}
        {option.label}
      </label>
    );
  }

  return (
    <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-20">
      <form noValidate onSubmit={handleSubmit}>
        <div className="flex items-center gap-4">
          <div className="flex flex-1 gap-2" aria-hidden="true">
            {TITLES.map((title, index) => (
              <span
                key={title}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors",
                  index < step ? "bg-brand-primary" : "bg-green-200"
                )}
              />
            ))}
          </div>
          <p className="text-sm font-medium text-muted-foreground">
            Passo {step} de 3
          </p>
        </div>

        <h2
          ref={headingRef}
          tabIndex={-1}
          className="mt-6 text-2xl font-bold tracking-tight outline-none sm:text-3xl"
        >
          {TITLES[step - 1]}
        </h2>

        {step === 1 && (
          <div className="mt-6 space-y-7">
            <div>
              <label htmlFor="request-description" className="sr-only">
                Descreva o que precisa
              </label>
              <textarea
                id="request-description"
                name="description"
                rows={4}
                maxLength={600}
                value={draft.description}
                onChange={(event) => updateDescription(event.target.value)}
                aria-invalid={Boolean(errors.description)}
                aria-describedby={
                  errors.description ? "description-error" : undefined
                }
                placeholder={`Por exemplo: ${(service ?? POPULAR_REQUEST_SERVICES[0]).example.toLocaleLowerCase("pt-PT")}`}
                className={cn(FIELD_CLASS, "resize-none py-4 leading-7")}
              />
              <FieldError id="description-error" message={errors.description} />
              {isHealthRequest(draft.description) && (
                <p className="mt-3 rounded-2xl bg-muted p-4 text-sm leading-6">
                  Se for um pedido de saúde, não o escreva aqui. Fale diretamente
                  com um dos{" "}
                  <Link
                    href="/setores/saude"
                    className="font-semibold text-green-800 underline underline-offset-4"
                  >
                    negócios de saúde na Montra
                  </Link>
                  .
                </p>
              )}
            </div>

            <PhotoField
              photo={draft.photo}
              onChange={(photo) => update({ photo })}
            />

            <fieldset>
              <legend className="font-semibold">
                {service && !chosen
                  ? "Parece ser isto. Está certo?"
                  : "Tipo de serviço"}
              </legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {visibleServices.map(renderService)}
                <button
                  type="button"
                  aria-expanded={showAll}
                  onClick={() => setShowAll((current) => !current)}
                  className="min-h-12 cursor-pointer rounded-full px-4 text-base font-medium text-green-800 underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-green-600/30"
                >
                  {showAll ? "Ver menos" : "Ver todos"}
                </button>
              </div>
              {showAll && (
                <div className="mt-6 space-y-6">
                  {REQUEST_SERVICE_GROUPS.map((group) => {
                    const options = REQUEST_SERVICES.filter(
                      (option) =>
                        option.group === group &&
                        !visibleServices.includes(option)
                    );
                    return options.length > 0 ? (
                      <div key={group} role="group" aria-label={group}>
                        <p className="mb-2 text-sm font-medium text-muted-foreground">
                          {group}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {options.map(renderService)}
                        </div>
                      </div>
                    ) : null;
                  })}
                </div>
              )}
              <FieldError id="service-error" message={errors.service} />
            </fieldset>

            {isClosed && service && (
              <ClosedService
                service={service}
                businesses={businesses}
                onTryExamples={tryExamples}
              />
            )}
          </div>
        )}

        {step === 2 && (
          <div className="mt-7 space-y-9">
            <Choices
              legend="Zona"
              name="locality"
              options={BUSINESS_LOCALITIES.map((locality) => ({
                value: locality,
                label: locality
              }))}
              value={draft.locality}
              error={errors.locality}
              onChange={(locality) => {
                update({ locality });
                if (!usesExamples) chooseRecipients(null);
              }}
            />
            <Choices
              legend="Para quando"
              name="timing"
              options={QUOTE_REQUEST_TIMINGS.map((timing) => ({
                value: timing,
                label: quoteRequestTimingLabels[timing]
              }))}
              value={draft.timing}
              error={errors.timing}
              onChange={(timing) => update({ timing })}
            />
          </div>
        )}

        {step === 3 && (
          <div className="mt-6 space-y-6">
            <div>
              <label htmlFor="request-name" className="font-semibold">
                Nome
              </label>
              <input
                id="request-name"
                name="name"
                autoComplete="name"
                maxLength={120}
                value={draft.name}
                onChange={(event) => update({ name: event.target.value })}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "name-error" : undefined}
                className={cn(FIELD_CLASS, "mt-2 h-14")}
              />
              <FieldError id="name-error" message={errors.name} />
            </div>
            <div>
              <label htmlFor="request-phone" className="font-semibold">
                Telefone
              </label>
              <input
                id="request-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                maxLength={30}
                value={draft.phone}
                onChange={(event) => update({ phone: event.target.value })}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? "phone-error" : "phone-help"}
                className={cn(FIELD_CLASS, "mt-2 h-14")}
              />
              <FieldError id="phone-error" message={errors.phone} />
              {!errors.phone && (
                <p id="phone-help" className="mt-2 text-sm text-muted-foreground">
                  É por aqui que os negócios falam consigo.
                </p>
              )}
            </div>
            <Choices
              legend="A que horas podem ligar"
              name="callTime"
              options={REQUEST_CALL_TIMES.map((callTime) => ({
                value: callTime,
                label: requestCallTimeLabels[callTime]
              }))}
              value={draft.callTime}
              error={errors.callTime}
              onChange={(callTime) => update({ callTime })}
            />
            <div>
              <label htmlFor="request-email" className="font-semibold">
                Email{" "}
                <span className="font-normal text-muted-foreground">(facultativo)</span>
              </label>
              <input
                id="request-email"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={160}
                value={draft.email}
                onChange={(event) => update({ email: event.target.value })}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "email-error" : "email-help"}
                className={cn(FIELD_CLASS, "mt-2 h-14")}
              />
              <FieldError id="email-error" message={errors.email} />
              {!errors.email && (
                <p id="email-help" className="mt-2 text-sm text-muted-foreground">
                  Para o avisarmos se ninguém responder em 24 horas. Não é mostrado
                  aos negócios.
                </p>
              )}
            </div>

            <RecipientPicker
              options={recipientOptions}
              selected={recipientIds}
              error={recipientsError}
              onChange={chooseRecipients}
            />

            <div className="lg:hidden">
              <p className="mb-3 font-semibold">O negócio vai ler isto</p>
              <RequestNote draft={draft} />
            </div>

            {service && (
              <div>
                <p className="font-semibold">Antes de enviar</p>
                <ul className="mt-3 space-y-2 leading-7">
                  {[
                    "É grátis e não o obriga a contratar ninguém.",
                    "O seu telefone é mostrado só à Montra e aos negócios que escolheu.",
                    "Pode ver quantos negócios viram o pedido e fechá-lo quando quiser."
                  ].map((point) => (
                    <li key={point} className="flex gap-3">
                      <Check
                        className="mt-1 size-5 shrink-0 text-green-700"
                        aria-hidden="true"
                      />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            )}

          </div>
        )}

        {!isClosed && (
          <div className="mt-9 flex items-center gap-3">
            {step > 1 && (
              <Button
                type="button"
                variant="outline"
                className="h-14 px-5 text-base"
                onClick={() =>
                  window.history.pushState(
                    null,
                    "",
                    `/pedir-orcamento?passo=${step - 1}`
                  )
                }
              >
                <ArrowLeft />
                Voltar
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              className="h-14 flex-1 px-7 text-base font-semibold sm:flex-none"
            >
              {step === 3 ? "Enviar pedido" : "Continuar"}
              {step === 3 ? <Send /> : <ArrowRight />}
            </Button>
          </div>
        )}

        {step === 3 && service && (
          <p className="mt-4 max-w-prose text-sm leading-6 text-muted-foreground">
            Ao enviar, autoriza a Montra Montijo a partilhar este pedido, o
            seu nome e o seu telefone com esses negócios.
          </p>
        )}
      </form>

      <aside className="sticky top-28 hidden lg:block">
        <p className="mb-4 text-sm font-medium text-muted-foreground">
          O negócio vai ler isto
        </p>
        <RequestNote draft={draft} />
      </aside>
    </div>
  );
}
