"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Eye, Phone, X } from "lucide-react";

import RequestCard from "@/components/service-requests/RequestCard";
import {
  readRequest,
  readTestBusiness,
  saveTestBusiness
} from "@/components/service-requests/draft-storage";
import { RECEIVED_EXAMPLES } from "@/components/service-requests/example-requests";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  EMPTY_SERVICE_REQUEST,
  parseRequestPhone,
  POPULAR_REQUEST_SERVICES
} from "@/lib/service-request";
import { hasLink } from "@/lib/service-request-filter";
import {
  canSeePhone,
  type RequestRecipient
} from "@/lib/service-request-tracking";
import { Routes } from "@/types";

const EXAMPLE_REQUEST = {
  ...EMPTY_SERVICE_REQUEST,
  description: POPULAR_REQUEST_SERVICES[0].example,
  service: POPULAR_REQUEST_SERVICES[0].slug,
  locality: "Montijo",
  timing: "this_week",
  name: "Ana (exemplo)",
  phone: "210 000 000"
};

const BUTTON = "h-14 w-full px-6 text-base sm:w-auto";

/** O que o negócio abre a partir do email. */
function BusinessRequest() {
  const searchParams = useSearchParams();
  const example = RECEIVED_EXAMPLES.find(
    ({ id }) => id === searchParams.get("pedido")
  );
  const isFromAccount = searchParams.get("origem") === "conta";
  const [request] = useState(
    () => example?.request ?? readRequest("sent") ?? EXAMPLE_REQUEST
  );
  const [isClosed] = useState(() =>
    example ? Boolean(example.isClosed) : Boolean(readRequest("closed"))
  );
  const [business, setBusiness] = useState(() => readTestBusiness(example?.id));
  const [message, setMessage] = useState(business.message ?? "");
  const [messageError, setMessageError] = useState("");
  const phone = parseRequestPhone(request.phone);
  const isChoosing = request.contactMode === "choose";
  const showsPhone = canSeePhone(request.contactMode, business);
  const { response } = business;

  function updateBusiness(changes: Partial<RequestRecipient>) {
    const next = { ...business, ...changes };
    setBusiness(next);
    saveTestBusiness(next, example?.id);
  }

  const backLink = isFromAccount && (
    <Link
      href={Routes.PEDIDOS_ORCAMENTO}
      className="-mt-2 mb-4 inline-flex min-h-11 items-center gap-2 font-semibold text-green-800 underline underline-offset-4"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Pedidos recebidos
    </Link>
  );
  const testLink = !example && (
    <Link
      href={`/fazer-pedido/acompanhar?servico=${request.service}`}
      className="mt-8 flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
    >
      Versão de teste: ver o lado de quem pediu
    </Link>
  );

  if (isClosed) {
    return (
      <div className="max-w-xl">
        {backLink}
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Este pedido já está resolvido
        </h1>
        <p className="mt-3 text-lg leading-8 text-brand-ink/75">
          O cliente fechou-o. Avisamos por email quando houver outro.
        </p>
        {testLink}
      </div>
    );
  }

  const declineButton = (
    <Button
      type="button"
      variant="outline"
      className={`${BUTTON} bg-white`}
      onClick={() => updateBusiness({ response: "declined" })}
    >
      <X />
      Não posso
    </Button>
  );
  const callButton = phone && (
    <Button asChild variant="primary" className={`${BUTTON} font-semibold`}>
      <a href={`tel:+351${phone.replace(/\D/g, "")}`}>
        <Phone />
        Ligar {phone}
      </a>
    </Button>
  );

  function renderActions() {
    if (isChoosing && business.isChosen) {
      return (
        <>
          <p className="mb-4 text-lg font-semibold">
            O cliente escolheu o seu negócio. Já lhe pode ligar.
          </p>
          {callButton}
        </>
      );
    }

    if (response === "declined" || response === "interested") {
      const isInterested = response === "interested";
      return (
        <>
          <p className="text-lg font-semibold">
            {isInterested
              ? "Já dissemos ao cliente que tem interesse."
              : "Obrigado. Não precisa de fazer mais nada."}
          </p>
          <p className="mt-1 leading-7 text-brand-ink/75">
            {isInterested
              ? "Se o escolher, avisamos por email e o telefone aparece aqui."
              : "O cliente não vê o nome de quem não pode."}
          </p>
          <button
            type="button"
            className="mt-3 min-h-11 cursor-pointer font-semibold text-green-800 underline underline-offset-4"
            onClick={() => updateBusiness({ response: null })}
          >
            Mudar a resposta
          </button>
        </>
      );
    }

    if (isChoosing) {
      return (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (hasLink(message)) {
              setMessageError(
                "Retire o link. O cliente já vê a página do seu negócio."
              );
              return;
            }
            updateBusiness({
              response: "interested",
              message: message.trim()
            });
          }}
        >
          <p className="leading-7">
            O cliente quer ver primeiro quem tem interesse. Depois escolhe a
            quem mostra o telefone.
          </p>
          <label
            htmlFor="business-message"
            className="mt-5 block font-semibold"
          >
            Mensagem{" "}
            <span className="font-normal text-muted-foreground">
              (facultativa)
            </span>
          </label>
          <input
            id="business-message"
            maxLength={160}
            value={message}
            onChange={(event) => {
              setMessage(event.target.value);
              setMessageError("");
            }}
            aria-invalid={Boolean(messageError)}
            aria-describedby={
              messageError ? "business-message-error" : undefined
            }
            placeholder="Por exemplo: posso ir ver na quinta"
            className="mt-2 h-14 w-full rounded-2xl border border-brand-ink/20 bg-white px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:border-green-600 focus-visible:ring-3 focus-visible:ring-green-600/25 aria-invalid:border-destructive"
          />
          {messageError && (
            <p
              id="business-message-error"
              role="alert"
              className="mt-2 text-sm font-medium text-destructive"
            >
              {messageError}
            </p>
          )}
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Button
              type="submit"
              variant="primary"
              className={`${BUTTON} font-semibold`}
            >
              <Check />
              Tenho interesse
            </Button>
            {declineButton}
          </div>
          <p className="mt-4 text-sm leading-6 text-brand-ink/75">
            O cliente vê o nome do seu negócio, a página e a mensagem. É grátis.
          </p>
        </form>
      );
    }

    return (
      <>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {/* Só o botão conta como visto: há programas de email que abrem os links. */}
          {showsPhone ? (
            callButton
          ) : (
            <Button
              type="button"
              variant="primary"
              className={`${BUTTON} font-semibold`}
              onClick={() => updateBusiness({ hasSeenContact: true })}
            >
              <Eye />
              Ver contacto
            </Button>
          )}
          {showsPhone && response === null && (
            <Button
              type="button"
              variant="outline"
              className={`${BUTTON} bg-white`}
              onClick={() => updateBusiness({ response: "will_contact" })}
            >
              <Check />
              Vou contactar
            </Button>
          )}
          {response === null && declineButton}
        </div>
        <p className="mt-4 leading-7 text-brand-ink/75">
          {response === "will_contact"
            ? "O cliente já sabe que o seu negócio vai falar com ele."
            : showsPhone
              ? "Se marcar “Vou contactar”, o cliente vê o nome do seu negócio."
              : "Ver o contacto é grátis. O cliente fica a saber que mais um negócio viu, sem ver o nome."}
        </p>
      </>
    );
  }

  return (
    <div className="max-w-xl">
      {backLink}
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        Pode fazer este serviço?
      </h1>
      <RequestCard
        draft={request}
        hiddenPhone={
          showsPhone
            ? undefined
            : isChoosing
              ? "Só para quem o cliente escolher"
              : "Escondido"
        }
        className="mt-6"
      />
      <div className="mt-7" aria-live="polite">
        {renderActions()}
      </div>
      {testLink}
    </div>
  );
}

export default dynamic(() => Promise.resolve(BusinessRequest), {
  ssr: false,
  loading: () => <Skeleton className="h-96 w-full max-w-xl rounded-2xl" />
});
