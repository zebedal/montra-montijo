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
  buildServiceRequestEmail,
  buildServiceRequestFollowUpEmail,
  type RequestAlternative
} from "@/lib/emails/service-request";
import {
  EMPTY_SERVICE_REQUEST,
  parseRequestContact
} from "@/lib/service-request";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "aprovar", label: "1. A Montra aprova" },
  { id: "negocio", label: "2. O negócio recebe" },
  { id: "seguimento", label: "3. Dois dias depois" }
] as const;

type TabId = (typeof TABS)[number]["id"];

type Props = {
  service: { slug: string; label: string; example: string };
  /** `null` quando não foi possível saber. */
  recipientCount: number | null;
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

function RequestDemo({ service, recipientCount, alternatives }: Props) {
  const [tab, setTab] = useState<TabId>("aprovar");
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
          contact: "ana@example.com"
        };
  });
  const hasEmail = parseRequestContact(request.contact)?.type === "email";
  const serviceName = service.label.toLocaleLowerCase("pt-PT");

  return (
    <>
      <div
        role="group"
        aria-label="Fases do pedido"
        className="flex flex-wrap gap-2"
      >
        {TABS.map(({ id, label }) => (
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
            {label}
          </button>
        ))}
      </div>

      <div className="mt-8 max-w-2xl" aria-live="polite">
        {tab === "aprovar" && (
          <>
            <p className="mb-5 leading-7">
              É isto que a Montra vê antes de o pedido seguir.{" "}
              {recipientCount !== null && (
                <strong>
                  {recipientCount === 0
                    ? `Hoje, nenhum negócio de ${serviceName} tem dono registado, por isso ninguém o receberia.`
                    : recipientCount === 1
                      ? `Hoje, seguiria para 1 negócio de ${serviceName}.`
                      : `Hoje, seguiria para ${recipientCount} negócios de ${serviceName}.`}
                </strong>
              )}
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
              Todos os negócios com dono recebem este email ao mesmo tempo, em
              qualquer plano.
            </p>
            <EmailFrame
              {...buildServiceRequestEmail(request, "O seu negócio")}
            />
          </>
        )}

        {tab === "seguimento" && (
          <>
            <p className="mb-5 leading-7">
              A Montra não sabe quem respondeu, por isso pergunta e dá outros
              contactos.
              {!hasEmail &&
                " Este pedido só tem telefone, por isso a pessoa não receberia este email. Os mesmos contactos aparecem-lhe logo depois de enviar."}
            </p>
            <EmailFrame
              {...buildServiceRequestFollowUpEmail(request, alternatives)}
            />
          </>
        )}
      </div>

      <Link
        href={`/pedir-orcamento/enviado?servico=${service.slug}`}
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
