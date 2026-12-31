"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Check, Eye, Phone, X } from "lucide-react";

import RequestNote from "@/components/service-requests/RequestNote";
import { readRequest } from "@/components/service-requests/draft-storage";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  EMPTY_SERVICE_REQUEST,
  parseRequestPhone,
  POPULAR_REQUEST_SERVICES
} from "@/lib/service-request";
import type { RequestRecipient } from "@/lib/service-request-tracking";

const EXAMPLE_REQUEST = {
  ...EMPTY_SERVICE_REQUEST,
  description: POPULAR_REQUEST_SERVICES[0].example,
  service: POPULAR_REQUEST_SERVICES[0].slug,
  locality: "Montijo",
  timing: "this_week",
  name: "Ana (exemplo)",
  phone: "210 000 000"
};

/** O que o negócio abre a partir do email. */
function BusinessRequest() {
  const [request] = useState(() => readRequest("sent") ?? EXAMPLE_REQUEST);
  const [isClosed] = useState(() => Boolean(readRequest("closed")));
  // Só o botão conta como visto: há programas de email que abrem os links.
  const [hasSeenContact, setHasSeenContact] = useState(false);
  const [response, setResponse] = useState<RequestRecipient["response"]>(null);
  const phone = parseRequestPhone(request.phone);

  if (isClosed) {
    return (
      <div className="max-w-xl">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Este pedido já está resolvido
        </h1>
        <p className="mt-3 text-lg leading-8 text-brand-ink/75">
          O cliente fechou-o. Avisamos por email quando houver outro.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-xl">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        Pode fazer este serviço?
      </h1>
      <RequestNote
        draft={request}
        isPhoneHidden={!hasSeenContact}
        className="mt-7"
      />

      <div className="mt-7" aria-live="polite">
        {response === "declined" ? (
          <>
            <p className="text-lg font-semibold">
              Obrigado. Não precisa de fazer mais nada.
            </p>
            <p className="mt-1 text-muted-foreground">
              O cliente não vê o nome de quem não pode.
            </p>
          </>
        ) : (
          <>
            <div className="flex flex-wrap gap-3">
              {hasSeenContact && phone ? (
                <Button
                  asChild
                  variant="primary"
                  className="h-14 px-7 text-base font-semibold"
                >
                  <a href={`tel:+351${phone.replace(/\D/g, "")}`}>
                    <Phone />
                    Ligar {phone}
                  </a>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  className="h-14 px-7 text-base font-semibold"
                  onClick={() => setHasSeenContact(true)}
                >
                  <Eye />
                  Ver contacto
                </Button>
              )}
              {hasSeenContact && response === null && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-14 px-6 text-base"
                  onClick={() => setResponse("will_contact")}
                >
                  <Check />
                  Vou contactar
                </Button>
              )}
              {response === null && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-14 px-6 text-base"
                  onClick={() => setResponse("declined")}
                >
                  <X />
                  Não posso
                </Button>
              )}
            </div>
            <p className="mt-4 leading-7 text-muted-foreground">
              {response === "will_contact"
                ? "O cliente já sabe que vai falar com ele."
                : hasSeenContact
                  ? "Se marcar “Vou contactar”, o cliente vê o nome do seu negócio."
                  : "Ver o contacto é grátis. O cliente fica a saber que mais um negócio viu, sem ver o nome."}
            </p>
          </>
        )}
        {response !== null && (
          <button
            type="button"
            className="mt-4 min-h-11 cursor-pointer font-semibold text-green-800 underline underline-offset-4"
            onClick={() => setResponse(null)}
          >
            Mudar a resposta
          </button>
        )}
      </div>

      <Link
        href={`/pedir-orcamento/acompanhar?servico=${request.service}`}
        className="mt-10 inline-block text-sm font-medium underline underline-offset-4"
      >
        Versão de teste: ver o que o cliente vê
      </Link>
    </div>
  );
}

export default dynamic(() => Promise.resolve(BusinessRequest), {
  ssr: false,
  loading: () => <Skeleton className="h-96 w-full max-w-xl rounded-2xl" />
});
