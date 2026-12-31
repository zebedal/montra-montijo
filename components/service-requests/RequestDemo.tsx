"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Check, X } from "lucide-react";

import RequestNote from "@/components/service-requests/RequestNote";
import { readRequest } from "@/components/service-requests/draft-storage";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  buildServiceRequestChosenEmail,
  buildServiceRequestConfirmationEmail,
  buildServiceRequestEmail,
  buildServiceRequestFollowUpEmail,
  buildServiceRequestInterestEmail,
  type RequestAlternative
} from "@/lib/emails/service-request";
import {
  EMPTY_SERVICE_REQUEST,
  type RequestContactMode,
  type RequestService
} from "@/lib/service-request";
import { cn } from "@/lib/utils";

const TAB_LABELS = {
  confirmacao: "Confirmação",
  aprovar: "A Montra aprova",
  negocio: "O negócio recebe",
  interesse: "Há um interessado",
  escolhido: "O negócio é escolhido",
  seguimento: "Sem resposta em 24 horas"
} as const;

type TabId = keyof typeof TAB_LABELS;

const TABS: Record<RequestContactMode, TabId[]> = {
  call: ["confirmacao", "aprovar", "negocio", "seguimento"],
  choose: [
    "confirmacao",
    "aprovar",
    "negocio",
    "interesse",
    "escolhido",
    "seguimento"
  ]
};

// No lançamento, cada link leva um código próprio.
const TRACKING_URL = "https://www.montramontijo.pt/fazer-pedido/acompanhar";
const BUSINESS_URL = "https://www.montramontijo.pt/fazer-pedido/negocio";

type Props = {
  service: RequestService;
  alternatives: RequestAlternative[];
};

function EmailFrame({ subject, html }: { subject: string; html: string }) {
  return (
    <div className="overflow-hidden rounded-2xl border bg-white">
      <p className="border-b px-5 py-4 text-sm">
        <span className="text-muted-foreground">Assunto: </span>
        <strong>{subject}</strong>
      </p>
      <iframe
        title={`Email: ${subject}`}
        srcDoc={html}
        sandbox=""
        className="h-[820px] w-full"
      />
    </div>
  );
}

function RequestDemo({ service, alternatives }: Props) {
  const [tab, setTab] = useState<TabId>("confirmacao");
  const [rejected, setRejected] = useState(false);
  const [request] = useState(() => {
    const sent = readRequest("sent");
    return sent?.service === service.slug
      ? sent
      : {
          ...EMPTY_SERVICE_REQUEST,
          description: service.example,
          service: service.slug,
          locality: "Montijo",
          timing: "this_week",
          name: "Ana (exemplo)",
          phone: "210 000 000",
          email: "ana@example.com"
        };
  });
  const hasEmail = Boolean(request.email.trim());

  return (
    <>
      <div
        role="group"
        aria-label="Fases do pedido"
        className="flex flex-wrap gap-2"
      >
        {TABS[request.contactMode === "choose" ? "choose" : "call"].map(
          (id, index) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                "min-h-12 cursor-pointer rounded-full border px-5 font-medium outline-none focus-visible:ring-3 focus-visible:ring-green-600/30",
                tab === id
                  ? "border-green-700 bg-green-700 text-white"
                  : "border-brand-ink/20 bg-white hover:border-green-500"
              )}
            >
              {index + 1}. {TAB_LABELS[id]}
            </button>
          )
        )}
      </div>

      <div className="mt-8 max-w-2xl" aria-live="polite">
        {tab === "confirmacao" && (
          <>
            <p className="mb-5 leading-7">
              {hasEmail
                ? "A pessoa recebe este email logo depois de enviar."
                : "Este pedido não tem email, por isso a pessoa não recebe esta mensagem. Fica com o link que aparece depois de enviar."}
            </p>
            <EmailFrame
              {...buildServiceRequestConfirmationEmail(request, TRACKING_URL)}
            />
          </>
        )}

        {tab === "aprovar" && (
          <>
            <p className="mb-5 leading-7">
              É isto que a Montra vê antes de o pedido seguir para os negócios.
            </p>
            <RequestNote draft={request} />
            {rejected ? (
              <div className="mt-6 leading-7">
                <p>
                  Pedido recusado. Não segue para nenhum negócio.{" "}
                  <button
                    type="button"
                    className="cursor-pointer font-semibold text-green-800 underline underline-offset-4"
                    onClick={() => setRejected(false)}
                  >
                    Desfazer
                  </button>
                </p>
              </div>
            ) : (
              <div className="mt-6 flex gap-3">
                <Button
                  type="button"
                  variant="primary"
                  className="h-12 px-6 text-base font-semibold"
                  onClick={() => setTab("negocio")}
                >
                  <Check />
                  Aprovar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-12 px-6 text-base"
                  onClick={() => setRejected(true)}
                >
                  <X />
                  Recusar
                </Button>
              </div>
            )}
          </>
        )}

        {tab === "negocio" && (
          <>
            <p className="mb-5 leading-7">
              Todos os negócios do serviço com dono recebem este email ao mesmo
              tempo, em qualquer plano. O telefone não vai no email.{" "}
              <Link
                href="/fazer-pedido/negocio"
                className="font-semibold text-green-800 underline underline-offset-4"
              >
                Abrir o pedido como negócio
              </Link>
            </p>
            <EmailFrame
              {...buildServiceRequestEmail(
                request,
                "O seu negócio",
                BUSINESS_URL
              )}
            />
          </>
        )}

        {tab === "interesse" && (
          <>
            <p className="mb-5 leading-7">
              Sai para quem pediu, quando o primeiro negócio carrega em “Tenho
              interesse”. Os seguintes aparecem na página do pedido.
            </p>
            <EmailFrame
              {...buildServiceRequestInterestEmail(
                request,
                "Negócio de exemplo A",
                "Posso ir ver na quinta à tarde.",
                TRACKING_URL
              )}
            />
          </>
        )}

        {tab === "escolhido" && (
          <>
            <p className="mb-5 leading-7">
              Sai para cada negócio que a pessoa escolher.
            </p>
            <EmailFrame
              {...buildServiceRequestChosenEmail(
                request,
                "O seu negócio",
                BUSINESS_URL
              )}
            />
          </>
        )}

        {tab === "seguimento" && (
          <>
            <p className="mb-5 leading-7">
              Sai sozinho 24 horas depois de o pedido seguir, só se nenhum
              negócio tiver respondido.
              {!hasEmail &&
                " Este pedido não tem email, por isso a pessoa não receberia esta mensagem. Vê os mesmos contactos na página do pedido."}
            </p>
            <EmailFrame
              {...buildServiceRequestFollowUpEmail(
                request,
                alternatives,
                TRACKING_URL
              )}
            />
          </>
        )}
      </div>

      <Link
        href={`/fazer-pedido/enviado?servico=${service.slug}`}
        className="mt-10 inline-block font-semibold text-green-800 underline underline-offset-4"
      >
        Voltar ao pedido
      </Link>
    </>
  );
}

export default dynamic(() => Promise.resolve(RequestDemo), {
  ssr: false,
  loading: () => <Skeleton className="h-96 w-full max-w-2xl rounded-2xl" />
});
