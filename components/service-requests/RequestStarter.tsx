"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import {
  readRequest,
  saveRequest
} from "@/components/service-requests/draft-storage";
import { Button } from "@/components/ui/button";
import {
  EMPTY_SERVICE_REQUEST,
  suggestServices,
  type RequestService
} from "@/lib/service-request";
import { TERRA } from "@/lib/terra";

type Props = {
  /** Só os que já têm quem receba pedidos. */
  services: Pick<RequestService, "slug" | "label">[];
};

const MAX_SERVICES = 6;

/** O primeiro passo do pedido, já na página inicial. */
export default function RequestStarter({ services }: Props) {
  const router = useRouter();
  const [description, setDescription] = useState("");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (description.trim()) {
      // O texto não vai no endereço, porque pode ter dados pessoais.
      saveRequest("draft", {
        ...(readRequest("draft") ?? EMPTY_SERVICE_REQUEST),
        description: description.trim(),
        service: suggestServices(description)[0]?.slug ?? ""
      });
    }
    router.push("/fazer-pedido");
  }

  return (
    <section
      aria-labelledby="request-starter-title"
      className="border-b border-green-200 bg-brand-mint"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-6 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:gap-14 lg:px-8 lg:py-12">
        <div>
          <h2
            id="request-starter-title"
            className="text-2xl font-bold tracking-tight text-brand-ink sm:text-3xl"
          >
            Precisa de alguém para um serviço?
          </h2>
          <p className="mt-2 max-w-xl text-brand-ink/75">
            Diga-nos do que precisa. Enviamos o pedido a negócios {TERRA.of} que
            o podem ajudar, e são eles que o contactam.
          </p>
          <ul
            aria-label="Serviços que já aceitam pedidos"
            className="mt-5 flex flex-wrap gap-2"
          >
            {services.slice(0, MAX_SERVICES).map(({ slug, label }) => (
              <li key={slug}>
                <Link
                  href={`/fazer-pedido?servico=${slug}`}
                  className="flex min-h-11 items-center rounded-full border border-brand-ink/20 bg-white px-4 font-medium text-brand-ink outline-none hover:border-green-600 focus-visible:ring-3 focus-visible:ring-green-600/30"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <label htmlFor="request-starter" className="sr-only">
            De que precisa?
          </label>
          <input
            id="request-starter"
            value={description}
            maxLength={600}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Escreva do que precisa"
            className="h-14 w-full min-w-0 shrink-0 rounded-full sm:w-auto sm:flex-1 sm:shrink border border-brand-ink/20 bg-white px-6 text-base outline-none placeholder:text-muted-foreground focus-visible:border-green-600 focus-visible:ring-3 focus-visible:ring-green-600/25"
          />
          <Button
            type="submit"
            variant="primary"
            className="h-14 px-6 text-base font-semibold"
          >
            Fazer um pedido
            <ArrowRight />
          </Button>
        </form>
      </div>
    </section>
  );
}
