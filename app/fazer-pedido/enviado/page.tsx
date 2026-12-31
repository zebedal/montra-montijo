import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2 } from "lucide-react";

import PageContainer from "@/components/PageContainer";
import BusinessPhones from "@/components/service-requests/BusinessPhones";
import PreviewNotice from "@/components/service-requests/PreviewNotice";
import SentRequest from "@/components/service-requests/SentRequest";
import TrackingLink from "@/components/service-requests/TrackingLink";
import { getRequestBusinesses } from "@/lib/queries/request-businesses";
import {
  getRequestService,
  getServiceBusinessesLabel,
  isServiceRequestPreviewEnabled
} from "@/lib/service-request";

export const metadata: Metadata = {
  title: "Pedido enviado",
  robots: { index: false, follow: false }
};

type Props = {
  searchParams: Promise<{
    servico?: string | string[];
    contacto?: string | string[];
    estado?: string | string[];
  }>;
};

export default async function ServiceRequestSentPage({ searchParams }: Props) {
  if (!isServiceRequestPreviewEnabled()) notFound();

  const { servico, contacto, estado } = await searchParams;
  const service = getRequestService(
    typeof servico === "string" ? servico : null
  );
  if (!service) redirect("/fazer-pedido");

  const businesses = (
    (await getRequestBusinesses([service]))?.[service.slug] ?? []
  ).filter(({ phone }) => phone);
  const isChoosing = contacto === "choose";
  const nextSteps = [
    ...(estado === "confirmar"
      ? ["Vamos confirmar o pedido antes de o enviar aos negócios."]
      : []),
    ...(isChoosing
      ? [
          "O pedido segue para quem faz este serviço, sem o seu telefone.",
          "Avisamos por email quando houver interessados e escolhe com quem quer falar."
        ]
      : [
          "O pedido segue para quem faz este serviço. Quem puder ajudar liga-lhe."
        ]),
    "Se ninguém responder em 24 horas, mostramos-lhe outros contactos."
  ];

  return (
    <main className="min-h-[70vh] bg-brand-mint-light">
      <PreviewNotice />
      <PageContainer size="lg" className="py-6 sm:py-14">
        <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-20">
          <div>
            <CheckCircle2
              className="size-12 text-brand-primary"
              aria-hidden="true"
            />
            <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
              Já temos o seu pedido
            </h1>

            <h2 className="mt-9 text-lg font-bold">O que acontece agora</h2>
            <ol className="mt-4 space-y-4">
              {nextSteps.map((text, index) => (
                <li key={text} className="flex gap-4 leading-7">
                  <span
                    aria-hidden="true"
                    className="flex size-7 shrink-0 items-center justify-center rounded-full bg-green-200 text-sm font-bold text-green-900"
                  >
                    {index + 1}
                  </span>
                  {text}
                </li>
              ))}
            </ol>

            <TrackingLink />

            <Link
              href={`/fazer-pedido/demonstracao?servico=${service.slug}`}
              className="mt-7 inline-block text-sm font-medium underline underline-offset-4"
            >
              Versão de teste: ver o filtro e os emails
            </Link>

            {businesses.length > 0 && (
              <section className="mt-12">
                <h2 className="text-lg font-bold">Tem pressa? Ligue já</h2>
                <p className="mt-1 text-muted-foreground">
                  Alguns {getServiceBusinessesLabel(service)} que estão na
                  Montra.
                </p>
                <BusinessPhones businesses={businesses.slice(0, 5)} />
              </section>
            )}
          </div>

          <SentRequest />
        </div>
      </PageContainer>
    </main>
  );
}
