import { ArrowLeft } from "lucide-react";

import { getRequestService, type RequestService } from "@/lib/service-request";

const EXAMPLE_SERVICES = [
  "construcao-remodelacoes",
  "limpezas",
  "eventos",
  "mudancas",
  "explicacoes"
];

/** Mostra o tipo de pedidos que se podem fazer. Um clique preenche o campo. */
export default function RequestExamples({
  onPick
}: {
  onPick: (service: RequestService) => void;
}) {
  return (
    <section
      aria-labelledby="request-examples"
      className="rounded-3xl bg-white p-6 shadow-[0_18px_45px_rgba(18,60,43,0.16)]"
    >
      <h2 id="request-examples" className="text-lg font-bold">
        Exemplos do que pode pedir
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Carregue num para começar por aí.
      </p>
      <ul className="mt-3 divide-y">
        {EXAMPLE_SERVICES.map((slug) => {
          const service = getRequestService(slug);
          return (
            service && (
              <li key={slug}>
                <button
                  type="button"
                  className="group flex min-h-14 w-full cursor-pointer items-center gap-3 py-2 text-left leading-6 font-medium outline-none hover:text-green-800 focus-visible:underline"
                  onClick={() => onPick(service)}
                >
                  <ArrowLeft
                    aria-hidden="true"
                    className="size-4 shrink-0 text-brand-primary transition-transform group-hover:-translate-x-1"
                  />
                  {service.example}
                </button>
              </li>
            )
          );
        })}
      </ul>
    </section>
  );
}
