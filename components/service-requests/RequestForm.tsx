"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Send } from "lucide-react";
import { toast } from "sonner";

import PageContainer from "@/components/PageContainer";
import ClosedService from "@/components/service-requests/ClosedService";
import PhotoField from "@/components/service-requests/PhotoField";
import QuickDetails from "@/components/service-requests/QuickDetails";
import RecipientPicker from "@/components/service-requests/RecipientPicker";
import RequestExamples from "@/components/service-requests/RequestExamples";
import RequestHero from "@/components/service-requests/RequestHero";
import { callRequestApi } from "@/components/service-requests/request-api";
import RequestCard from "@/components/service-requests/RequestCard";
import {
  clearRequest,
  readRecipientChoice,
  readRequest,
  saveRecipientChoice,
  saveRequest,
  saveRequestAccess,
  type RecipientChoice,
  type RequestAccess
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
  OTHER_REQUEST_SERVICE,
  POPULAR_REQUEST_SERVICES,
  REQUEST_CALL_TIMES,
  REQUEST_CONTACT_MODES,
  requestCallTimeLabels,
  requestContactModes,
  REQUEST_SERVICE_GROUPS,
  REQUEST_SERVICES,
  suggestServices,
  type RequestService,
  type ServiceRequestDraft,
  type ServiceRequestErrors
} from "@/lib/service-request";
import {
  getRecipientOptions,
  isServiceOpen,
  type RequestBusinessOption
} from "@/lib/service-request-routing";
import { isHealthRequest } from "@/lib/service-request-filter";
import { cn } from "@/lib/utils";
import { TERRA } from "@/lib/terra";

const FIELD_CLASS =
  "w-full rounded-2xl border border-brand-ink/20 bg-white px-4 text-lg outline-none transition placeholder:text-muted-foreground focus-visible:border-green-600 focus-visible:ring-3 focus-visible:ring-green-600/25 aria-invalid:border-destructive";

const TITLES = [
  "O seu pedido",
  "Onde e para quando?",
  "Como quer ser contactado?",
  "Os seus dados"
];

const LAST_STEP = TITLES.length;

function FieldError({
  id,
  message,
  className
}: {
  id: string;
  message?: string;
  className?: string;
}) {
  return message ? (
    <p
      id={id}
      role="alert"
      className={cn("mt-2 text-sm font-medium text-destructive", className)}
    >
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
  /** Fora do site público, também se pode experimentar sem donos. */
  isTest: boolean;
};

export default function RequestForm({ businessesByService, isTest }: Props) {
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

  const [recipientChoice, setRecipientChoice] = useState(readRecipientChoice);
  const { excluded } = recipientChoice;
  const includesUnowned = isTest && recipientChoice.includesUnowned;
  const [recipientsError, setRecipientsError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [website, setWebsite] = useState("");

  const service = getRequestService(draft.service);
  const businesses = service ? (businessesByService[service.slug] ?? []) : [];
  const isOpen = isServiceOpen(businesses);
  const isClosed = Boolean(
    service && !isOpen && !(includesUnowned && businesses.length > 0)
  );
  const step = isClosed
    ? 1
    : getAllowedStep(Number(searchParams.get("passo")), draft);
  const recipientOptions = getRecipientOptions(
    businesses,
    includesUnowned && !isOpen
  );
  const recipientCount = recipientOptions.filter(
    ({ id }) => !excluded.includes(id)
  ).length;
  const isChoosing = draft.contactMode === "choose";
  const suggestions = suggestServices(draft.description);
  // "Outro serviço" fica sempre à vista, para ninguém desistir do pedido.
  // Depois da escolha fica só essa, para as opções rápidas caberem no ecrã.
  const isPicked = Boolean(service && chosen && !showAll);
  const visibleServices =
    isPicked && service
      ? [service]
      : [
          ...new Set([
            ...(suggestions.length > 0
              ? suggestions
              : POPULAR_REQUEST_SERVICES),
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
    setDraft((current) => ({
      ...current,
      // As opções rápidas são de cada serviço.
      ...(changes.service !== undefined && changes.service !== current.service
        ? { details: "" }
        : {}),
      ...changes
    }));
    setErrors((current) => {
      const next = { ...current };
      (Object.keys(changes) as (keyof ServiceRequestDraft)[]).forEach(
        (key) => delete next[key]
      );
      return next;
    });
  }

  function updateRecipients(changes: Partial<RecipientChoice>) {
    const next = { ...recipientChoice, ...changes };
    setRecipientChoice(next);
    saveRecipientChoice(next);
    setRecipientsError("");
  }

  function goToStep(nextStep: number) {
    window.history.pushState(null, "", `/fazer-pedido?passo=${nextStep}`);
  }

  function updateDescription(description: string) {
    update(
      chosen
        ? { description }
        : { description, service: suggestServices(description)[0]?.slug ?? "" }
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSending) return;
    const form = event.currentTarget;
    const stepErrors = getStepErrors(step, draft);
    setErrors(stepErrors);

    const firstError = Object.keys(stepErrors)[0];
    if (firstError) {
      form.querySelector<HTMLElement>(`[name="${firstError}"]`)?.focus();
      return;
    }

    if (step < LAST_STEP) {
      goToStep(step + 1);
      return;
    }

    if (recipientCount === 0) {
      setRecipientsError("Deixe pelo menos um negócio na lista.");
      return;
    }

    setIsSending(true);
    const result = await callRequestApi<RequestAccess>("", {
      draft,
      excluded,
      includesUnowned: includesUnowned && !isOpen,
      website
    });
    if (!result.data) {
      setIsSending(false);
      toast.error(result.error);
      return;
    }

    saveRequestAccess(result.data);
    saveRequest("sent", draft);
    clearRequest("draft");
    saveRecipientChoice(null);
    router.push(
      `/fazer-pedido/enviado?servico=${draft.service}&contacto=${draft.contactMode}`
    );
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
            setShowAll(false);
            update({ service: option.slug });
          }}
          className="sr-only"
        />
        {Icon && <Icon className="size-5 shrink-0" aria-hidden="true" />}
        {option.label}
      </label>
    );
  }

  const actions = !isClosed && (
    <div className="sticky bottom-0 z-20 -mx-4 mt-7 flex items-center gap-3 border-t bg-white px-4 py-3 sm:static sm:mx-0 sm:mt-9 sm:border-0 sm:bg-transparent sm:p-0">
      {step > 1 && (
        <Button
          type="button"
          variant="outline"
          className="h-14 px-5 text-base"
          onClick={() => goToStep(step - 1)}
        >
          <ArrowLeft />
          Voltar
        </Button>
      )}
      <Button
        type="submit"
        variant="primary"
        className="h-14 flex-1 px-7 text-base font-semibold sm:flex-none"
        disabled={isSending}
      >
        {isSending
          ? "A enviar..."
          : step === LAST_STEP
            ? "Enviar pedido"
            : "Continuar"}
        {step === LAST_STEP ? <Send /> : <ArrowRight />}
      </Button>
    </div>
  );

  const note = (
    <RequestCard
      draft={draft}
      hiddenPhone={isChoosing ? "Só para quem escolher" : undefined}
    />
  );

  if (step === 1) {
    return (
      <form noValidate onSubmit={handleSubmit}>
        <RequestHero
          aside={
            <RequestExamples
              onPick={({ slug, example }) => {
                update({ service: slug, description: example });
                document.getElementById("request-description")?.focus();
              }}
            />
          }
        >
          <div className="space-y-3">
            <div>
              <label htmlFor="request-description" className="sr-only">
                De que precisa?
              </label>
              <textarea
                id="request-description"
                name="description"
                rows={3}
                maxLength={600}
                value={draft.description}
                onChange={(event) => updateDescription(event.target.value)}
                aria-invalid={Boolean(errors.description)}
                aria-describedby={
                  errors.description ? "description-error" : undefined
                }
                placeholder={
                  isPicked && draft.service !== OTHER_REQUEST_SERVICE.slug
                    ? "Quer acrescentar alguma coisa? (facultativo)"
                    : `Por exemplo: ${(service ?? POPULAR_REQUEST_SERVICES[0]).example.toLocaleLowerCase("pt-PT")}`
                }
                className={cn(FIELD_CLASS, "resize-none py-4 leading-7")}
              />
              <FieldError
                id="description-error"
                message={errors.description}
                className="w-fit rounded-lg bg-white px-3 py-1"
              />
              {isHealthRequest(draft.description) && (
                <p className="mt-3 rounded-2xl bg-white p-4 text-sm leading-6 text-brand-ink">
                  Para proteger os seus dados de saúde, fale diretamente com um
                  dos{" "}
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
          </div>
          <div className="mt-7 space-y-7">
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
                  {showAll ? "Ver menos" : isPicked ? "Mudar" : "Ver todos"}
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

            {!isClosed && (
              <QuickDetails
                service={draft.service}
                details={draft.details}
                onChange={(details) => update({ details })}
              />
            )}

            {isClosed && service && (
              <ClosedService
                service={service}
                businesses={businesses}
                onTryUnowned={
                  isTest
                    ? () => updateRecipients({ includesUnowned: true })
                    : undefined
                }
              />
            )}
          </div>
          {actions}
        </RequestHero>
      </form>
    );
  }

  return (
    <PageContainer size="lg" className="py-0 sm:py-12">
      <div className="items-start lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-16">
        <form
          noValidate
          onSubmit={handleSubmit}
          className="-mx-4 bg-white px-4 pt-6 sm:mx-0 sm:rounded-3xl sm:p-8 sm:shadow-[0_18px_45px_rgba(18,60,43,0.1)]"
        >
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
              Passo {step} de {LAST_STEP}
            </p>
          </div>

          <h1
            ref={headingRef}
            tabIndex={-1}
            className="mt-5 text-2xl font-bold tracking-tight outline-none sm:text-3xl"
          >
            {TITLES[step - 1]}
          </h1>

          {step === 2 && (
            <div className="mt-6 space-y-8">
              <Choices
                legend="Zona"
                name="locality"
                options={BUSINESS_LOCALITIES.map((locality) => ({
                  value: locality,
                  label: locality
                }))}
                value={draft.locality}
                error={errors.locality}
                onChange={(locality) => update({ locality })}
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
            <div className="mt-6 space-y-8">
              <fieldset>
                <legend className="sr-only">Como quer ser contactado?</legend>
                <div className="space-y-3">
                  {REQUEST_CONTACT_MODES.map((mode) => (
                    <label
                      key={mode}
                      className="flex cursor-pointer gap-4 rounded-2xl border border-brand-ink/20 p-4 transition-colors hover:border-green-500 has-checked:border-green-700 has-checked:bg-brand-mint has-focus-visible:ring-3 has-focus-visible:ring-green-600/30 sm:p-5"
                    >
                      <input
                        type="radio"
                        name="contactMode"
                        value={mode}
                        checked={draft.contactMode === mode}
                        onChange={() => update({ contactMode: mode })}
                        className="mt-1 size-5 shrink-0 accent-green-700"
                      />
                      <span>
                        <span className="block text-lg leading-6 font-semibold">
                          {requestContactModes[mode].label}
                        </span>
                        <span className="mt-1 block leading-6 text-brand-ink/80">
                          {requestContactModes[mode].description}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
                <FieldError
                  id="contactMode-error"
                  message={errors.contactMode}
                />
              </fieldset>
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
            </div>
          )}

          {step === LAST_STEP && (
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
                  <p
                    id="phone-help"
                    className="mt-2 text-sm text-muted-foreground"
                  >
                    {isChoosing
                      ? "Fica escondido. Só o vê quem escolher."
                      : "É por aqui que os negócios falam consigo."}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="request-email" className="font-semibold">
                  Email
                  {!isChoosing && (
                    <span className="font-normal text-muted-foreground">
                      {" "}
                      (facultativo)
                    </span>
                  )}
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
                  <p
                    id="email-help"
                    className="mt-2 text-sm text-muted-foreground"
                  >
                    {isChoosing
                      ? "Para o avisarmos dos interessados."
                      : "Para o avisarmos se ninguém responder em 24 horas."}{" "}
                    Não é mostrado aos negócios.
                  </p>
                )}
              </div>

              {/* Só os robôs o veem e preenchem. */}
              <div aria-hidden="true" className="absolute -left-[9999px]">
                <label htmlFor="request-website">Não preencher</label>
                <input
                  id="request-website"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  maxLength={200}
                  value={website}
                  onChange={(event) => setWebsite(event.target.value)}
                />
              </div>

              <RecipientPicker
                options={recipientOptions}
                excluded={excluded}
                error={recipientsError}
                onChange={(ids) => updateRecipients({ excluded: ids })}
              />

              <details className="group -mt-6 border-b lg:hidden">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                  Rever o pedido
                  <ChevronDown
                    aria-hidden="true"
                    className="size-5 shrink-0 transition-transform group-open:rotate-180"
                  />
                </summary>
                <div className="pb-6">{note}</div>
              </details>

              <p className="text-sm leading-6 text-muted-foreground">
                É grátis e não o obriga a contratar ninguém. Ao enviar, autoriza
                a {TERRA.siteName} a partilhar o pedido e o seu nome com{" "}
                {recipientCount === 1
                  ? "o negócio que recebe o pedido."
                  : `os ${recipientCount} negócios que recebem o pedido.`}{" "}
                {isChoosing
                  ? "O telefone só é partilhado com quem escolher."
                  : "O telefone também é partilhado."}{" "}
                <Link
                  href="/politica-de-privacidade#pedidos-de-servico"
                  target="_blank"
                  className="font-medium text-green-800 underline underline-offset-4"
                >
                  Como tratamos os seus dados
                </Link>
              </p>
            </div>
          )}

          {actions}
        </form>

        <aside className="sticky top-28 hidden lg:block">
          <p className="mb-4 text-sm font-medium text-muted-foreground">
            O negócio vai ler isto
          </p>
          {note}
        </aside>
      </div>
    </PageContainer>
  );
}
