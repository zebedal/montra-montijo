"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Check, Eye, PhoneCall, Send } from "lucide-react";

import BusinessPhones from "@/components/service-requests/BusinessPhones";
import RequestNote from "@/components/service-requests/RequestNote";
import {
  clearRequest,
  readRequest,
  saveRequest
} from "@/components/service-requests/draft-storage";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getRequestService } from "@/lib/service-request";
import {
  summarizeRecipients,
  type RequestRecipient
} from "@/lib/service-request-tracking";
import type { RequestBusinessOption } from "@/lib/service-request-routing";
import { cn } from "@/lib/utils";

const example = (
  name: string,
  hasSeenContact = false,
  response: RequestRecipient["response"] = null
): RequestRecipient => ({
  name: `Negócio de exemplo ${name}`,
  hasSeenContact,
  response
});

// Dados inventados, para experimentar cada momento do pedido.
const EXAMPLES: {
  label: string;
  recipients: RequestRecipient[] | null;
  isOverdue?: boolean;
}[] = [
  { label: "Por aprovar", recipients: null },
  { label: "Enviado", recipients: [example("A"), example("B"), example("C")] },
  {
    label: "Visto",
    recipients: [example("A", true), example("B", true), example("C")]
  },
  {
    label: "24 horas sem resposta",
    recipients: [example("A", true), example("B"), example("C")],
    isOverdue: true
  },
  {
    label: "Vão contactar",
    recipients: [
      example("A", true, "will_contact"),
      example("B", true),
      example("C", true, "declined")
    ]
  },
  {
    label: "Ninguém pode",
    recipients: [
      example("A", true, "declined"),
      example("B", false, "declined"),
      example("C", true, "declined")
    ]
  }
];

function getHeadline(
  summary: ReturnType<typeof summarizeRecipients> | null,
  isOverdue: boolean
) {
  if (!summary) {
    return {
      title: "Estamos a ler o seu pedido",
      text: "Quando for aprovado, segue para os negócios e aparece aqui."
    };
  }
  if (summary.contacting.length > 0) {
    const count = summary.contacting.length;
    return {
      title:
        count === 1
          ? "1 negócio vai falar consigo"
          : `${count} negócios vão falar consigo`,
      text: "Esteja atento ao telefone. Pode ser um número que não conhece."
    };
  }
  if (summary.allDeclined) {
    return {
      title: "Desta vez, nenhum negócio pode",
      text: "Pode ligar a outro negócio ou fechar o pedido."
    };
  }
  if (isOverdue) {
    return {
      title: "Ainda ninguém respondeu",
      text: "Já passaram 24 horas. Não espere mais: ligue a outro negócio."
    };
  }
  if (summary.seen > 0) {
    return {
      title:
        summary.seen === 1
          ? "1 negócio viu o seu contacto"
          : `${summary.seen} negócios viram o seu contacto`,
      text: "Ainda nenhum disse se vai falar consigo. Podem ligar sem avisar aqui."
    };
  }
  return {
    title: "O seu pedido já seguiu",
    text: "Ainda ninguém o abriu."
  };
}

function RequestTracker({
  businesses
}: {
  /** Negócios do mesmo serviço, para quando ninguém responde. */
  businesses: RequestBusinessOption[];
}) {
  const [request] = useState(() => readRequest("sent"));
  const [isClosed, setIsClosed] = useState(() => Boolean(readRequest("closed")));
  const [stage, setStage] = useState(4);

  if (!request) {
    return (
      <div className="max-w-xl">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Não encontrámos este pedido
        </h1>
        <p className="mt-3 leading-7">
          Nesta versão de teste, o pedido só abre no separador onde foi feito.
        </p>
        <Button asChild variant="primary" className="mt-6 h-12 px-6 text-base">
          <Link href="/pedir-orcamento">Fazer um pedido</Link>
        </Button>
      </div>
    );
  }

  const recipients = EXAMPLES[stage].recipients;
  const isOverdue = Boolean(EXAMPLES[stage].isOverdue);
  const summary = recipients ? summarizeRecipients(recipients) : null;
  const headline = isClosed
    ? {
        title: "Pedido fechado",
        text: "Os negócios já não conseguem ver o seu contacto na Montra. Quem já o tinha visto pode tê-lo guardado."
      }
    : getHeadline(summary, isOverdue);
  const category = getRequestService(request.service)?.categories[0];
  const rows = summary
    ? [
        {
          icon: Send,
          label:
            summary.sent === 1
              ? "Enviado a 1 negócio"
              : `Enviado a ${summary.sent} negócios`,
          isDone: true
        },
        {
          icon: Eye,
          label:
            summary.seen === 0
              ? "Ainda ninguém viu"
              : summary.seen === 1
                ? "Visto por 1"
                : `Visto por ${summary.seen}`,
          isDone: summary.seen > 0
        },
        {
          icon: PhoneCall,
          label:
            summary.contacting.length > 0
              ? `Vai contactar: ${summary.contacting.join(", ")}`
              : "Ninguém disse que vai contactar",
          isDone: summary.contacting.length > 0
        }
      ]
    : [];

  return (
    <>
      {!isClosed && (
        <fieldset className="mb-9 rounded-xl bg-muted p-4 text-sm">
          <legend className="sr-only">Exemplo a mostrar</legend>
          <p className="font-medium">
            Versão de teste: escolha um momento. Os negócios são inventados.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {EXAMPLES.map(({ label }, index) => (
              <label
                key={label}
                className="flex min-h-11 cursor-pointer items-center rounded-full border bg-white px-4 font-medium has-checked:border-brand-ink has-checked:bg-brand-ink has-checked:text-white has-focus-visible:ring-3 has-focus-visible:ring-green-600/30"
              >
                <input
                  type="radio"
                  name="example"
                  checked={stage === index}
                  onChange={() => setStage(index)}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-20">
        <div>
          <div aria-live="polite">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              {headline.title}
            </h1>
            <p className="mt-3 max-w-prose text-lg leading-8 text-brand-ink/75">
              {headline.text}
            </p>
          </div>

          {!isClosed && rows.length > 0 && (
            <ul className="mt-8 divide-y divide-brand-line border-y border-brand-line">
              {rows.map(({ icon: Icon, label, isDone }) => (
                <li
                  key={label}
                  className={cn(
                    "flex min-h-16 items-center gap-4 py-3 text-lg",
                    isDone ? "font-semibold" : "text-muted-foreground"
                  )}
                >
                  <Icon
                    aria-hidden="true"
                    className={cn("size-5 shrink-0", isDone && "text-green-700")}
                  />
                  {label}
                </li>
              ))}
            </ul>
          )}

          {!isClosed &&
            (isOverdue || summary?.allDeclined) &&
            businesses.length > 0 && (
              <section className="mt-9">
                <h2 className="text-lg font-bold">Outros contactos</h2>
                <BusinessPhones businesses={businesses} />
              </section>
            )}

          {isClosed ? (
            <Button
              type="button"
              variant="outline"
              className="mt-8 h-12 px-6 text-base"
              onClick={() => {
                clearRequest("closed");
                setIsClosed(false);
              }}
            >
              Voltar a abrir
            </Button>
          ) : (
            <div className="mt-8">
              <Button
                type="button"
                variant="outline"
                className="h-12 px-6 text-base"
                onClick={() => {
                  saveRequest("closed", request);
                  setIsClosed(true);
                }}
              >
                <Check />
                Já resolvi
              </Button>
              <p className="mt-2 text-sm text-muted-foreground">
                Fecha o pedido e esconde o seu contacto aos negócios.
              </p>
            </div>
          )}

          {!isClosed && category && (
            <Link
              href={`/categorias/${category}`}
              className="mt-8 inline-block font-semibold text-green-800 underline underline-offset-4"
            >
              Ver os negócios deste serviço
            </Link>
          )}
        </div>
        <RequestNote draft={request} />
      </div>
    </>
  );
}

export default dynamic(() => Promise.resolve(RequestTracker), {
  ssr: false,
  loading: () => <Skeleton className="h-96 w-full rounded-2xl" />
});
