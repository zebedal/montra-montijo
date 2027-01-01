"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Check, Eye, PhoneCall, Send } from "lucide-react";

import BusinessPhones from "@/components/service-requests/BusinessPhones";
import RequestCard, {
  type RequestStatus
} from "@/components/service-requests/RequestCard";
import { readRequestAccess } from "@/components/service-requests/draft-storage";
import { getBusinessPath } from "@/components/service-requests/request-api";
import { useRequestAccess } from "@/components/service-requests/useRequestAccess";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getRequestService } from "@/lib/service-request";
import type { TrackedRequest } from "@/lib/service-request-tracking";
import {
  getOtherContacts,
  type RequestBusinessOption
} from "@/lib/service-request-routing";
import { cn } from "@/lib/utils";

function getHeadline(
  summary: TrackedRequest["summary"],
  isOverdue: boolean,
  isChoosing: boolean
) {
  if (summary.interested.length > 0) {
    const count = summary.interested.length;
    const chosen = summary.interested.filter(({ isChosen }) => isChosen).length;
    return chosen > 0
      ? {
          title:
            chosen === 1
              ? "1 negócio já lhe pode ligar"
              : `${chosen} negócios já lhe podem ligar`,
          text: "Esteja atento ao telefone. Pode ser um número que não conhece."
        }
      : {
          title:
            count === 1
              ? "1 negócio tem interesse"
              : `${count} negócios têm interesse`,
          text: "Escolha com quem quer falar. Só esses veem o seu telefone."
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
      text: "Pode ligar diretamente a um negócio ou fechar o pedido."
    };
  }
  if (isOverdue) {
    return {
      title: "Ainda ninguém respondeu",
      text: "Já passaram 24 horas. Não espere mais: ligue diretamente."
    };
  }
  if (isChoosing) {
    return {
      title: "O seu pedido já seguiu",
      text: "Avisamos por email quando houver interessados."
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
  businessesByService
}: {
  /** Outros contactos, para quando ninguém responde. */
  businessesByService: Record<string, RequestBusinessOption[]>;
}) {
  const { token, data, error, isMissing, isSaving, act } =
    useRequestAccess<TrackedRequest>("/tracking");
  const [access] = useState(readRequestAccess);

  if (!data) {
    if (!error) return <Skeleton className="h-96 w-full rounded-2xl" />;
    return (
      <div className="max-w-xl">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {isMissing ? "Não encontrámos este pedido" : "Não abriu à primeira"}
        </h1>
        <p className="mt-3 text-lg leading-8 text-brand-ink/75">
          {isMissing
            ? "O link pode estar incompleto ou o pedido já saiu da Montra. Copie o link inteiro e tente outra vez."
            : error}
        </p>
        <Button asChild variant="primary" className="mt-6 h-12 px-6 text-base">
          <Link href="/fazer-pedido">Fazer um pedido</Link>
        </Button>
      </div>
    );
  }

  const { request, isClosed, isOverdue, summary } = data;
  const isChoosing = request.contactMode === "choose";
  const businesses = getOtherContacts(
    businessesByService[request.service] ?? [],
    data.businessIds
  );
  const headline = isClosed
    ? {
        title: "Pedido fechado",
        text: "Os negócios já não conseguem ver o pedido na Montra. Quem já tinha o seu telefone pode tê-lo guardado."
      }
    : getHeadline(summary, isOverdue, isChoosing);
  const category = getRequestService(request.service)?.categories[0];
  const rows = [
    {
      icon: Send,
      label:
        summary.sent === 1
          ? "Enviado a 1 negócio"
          : `Enviado a ${summary.sent} negócios`,
      isDone: true
    },
    ...(isChoosing
      ? []
      : [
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
        ])
  ];

  const status: RequestStatus = isClosed
    ? "resolved"
    : summary.contacting.length > 0 || summary.interested.length > 0
      ? "answered"
      : summary.seen > 0 && !isChoosing
        ? "seen"
        : "sent";

  return (
    <>
      {access?.token === token && access.testBusinessToken && (
        <p className="mb-8 rounded-xl border border-dashed border-brand-ink/30 p-4 text-sm font-medium">
          Versão de teste:{" "}
          <Link
            href={getBusinessPath(access.testBusinessToken)}
            className="font-semibold text-green-800 underline underline-offset-4"
          >
            responda como negócio
          </Link>{" "}
          e volte aqui para ver o resultado.
        </p>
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

          {!isClosed && summary.interested.length > 0 && (
            <ul className="mt-6 space-y-3">
              {summary.interested.map((recipient) => (
                <li
                  key={recipient.id}
                  className="rounded-2xl bg-white p-5 shadow-sm"
                >
                  <Link
                    href={`/negocio/${recipient.slug}`}
                    target="_blank"
                    className="text-lg font-bold underline underline-offset-4"
                  >
                    {recipient.name}
                  </Link>
                  {recipient.message && (
                    <p className="mt-1 leading-7 break-words">
                      {recipient.message}
                    </p>
                  )}
                  {recipient.isChosen ? (
                    <p className="mt-3 flex items-center gap-2 font-semibold text-green-800">
                      <Check className="size-5" aria-hidden="true" />
                      Já tem o seu telefone
                    </p>
                  ) : (
                    <Button
                      type="button"
                      variant="primary"
                      className="mt-4 h-12 w-full px-6 text-base font-semibold sm:w-auto"
                      disabled={isSaving}
                      onClick={() =>
                        act({ action: "choose", recipientId: recipient.id })
                      }
                    >
                      <PhoneCall />
                      Pode ligar-me
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {!isClosed && (
            <ul className="mt-8 divide-y border-y">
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
                    className={cn(
                      "size-5 shrink-0",
                      isDone && "text-green-700"
                    )}
                  />
                  {label}
                </li>
              ))}
            </ul>
          )}

          {!isClosed &&
            (isOverdue || summary.allDeclined) &&
            businesses.length > 0 && (
              <section className="mt-9">
                <h2 className="text-lg font-bold">Ligue diretamente</h2>
                <BusinessPhones businesses={businesses} />
              </section>
            )}

          {isClosed ? (
            <Button
              type="button"
              variant="outline"
              className="mt-8 h-12 px-6 text-base"
              disabled={isSaving}
              onClick={() => act({ action: "reopen" })}
            >
              Voltar a abrir
            </Button>
          ) : (
            <div className="mt-8">
              <Button
                type="button"
                variant="outline"
                className="h-12 bg-white px-6 text-base"
                disabled={isSaving}
                onClick={() => act({ action: "close" })}
              >
                <Check />
                Já resolvi
              </Button>
              <p className="mt-2 text-sm text-muted-foreground">
                Fecha o pedido e esconde o seu contacto aos negócios.
              </p>
            </div>
          )}

          {error && (
            <p role="alert" className="mt-4 font-medium text-destructive">
              {error}
            </p>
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
        <RequestCard
          draft={request}
          status={status}
          hiddenPhone={isChoosing ? "Só para quem escolher" : undefined}
        />
      </div>
    </>
  );
}

export default dynamic(() => Promise.resolve(RequestTracker), {
  ssr: false,
  loading: () => <Skeleton className="h-96 w-full rounded-2xl" />
});
