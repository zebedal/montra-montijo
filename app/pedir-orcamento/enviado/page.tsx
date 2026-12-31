import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, Phone } from "lucide-react";

import PageContainer from "@/components/PageContainer";
import PreviewNotice from "@/components/service-requests/PreviewNotice";
import SentRequest from "@/components/service-requests/SentRequest";
import TrackingLink from "@/components/service-requests/TrackingLink";
import { Button } from "@/components/ui/button";
import { getBusinessesByCategory } from "@/lib/queries/business";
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
  searchParams: Promise<{ servico?: string | string[] }>;
};

export default async function ServiceRequestSentPage({ searchParams }: Props) {
  if (!isServiceRequestPreviewEnabled()) notFound();

  const { servico } = await searchParams;
  const service = getRequestService(
    typeof servico === "string" ? servico : null
  );
  if (!service) redirect("/pedir-orcamento");

  const businesses = (
    await Promise.all(service.categories.map(getBusinessesByCategory))
  )
    .flat()
    .filter((business) => business.phone);
  const hasCategory = service.categories.length > 0;
  const businessesLabel = getServiceBusinessesLabel(service);
  const nextSteps = [
    "A Montra lê o pedido, para não passar publicidade nem enganos.",
    hasCategory
      ? `Segue para ${businessesLabel} do concelho.`
      : "Se houver negócios do concelho que façam este serviço, segue para eles.",
    "Quem puder ajudar liga-lhe. Compara e escolhe."
  ];

  return (
    <main className="min-h-[70vh] bg-white">
      <PreviewNotice />
      <PageContainer size="lg" className="py-10 sm:py-14">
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
              href={`/pedir-orcamento/demonstracao?servico=${service.slug}`}
              className="mt-7 inline-block text-sm font-medium underline underline-offset-4"
            >
              Versão de teste: ver a aprovação e os emails
            </Link>

            {businesses.length > 0 ? (
              <section className="mt-12">
                <h2 className="text-lg font-bold">Tem pressa? Ligue já</h2>
                <p className="mt-1 text-muted-foreground">
                  Alguns {businessesLabel} que estão na Montra.
                </p>
                <ul className="mt-4 divide-y divide-brand-line border-y border-brand-line">
                  {businesses.slice(0, 5).map((business) => (
                    <li
                      key={business.id}
                      className="flex items-center justify-between gap-4 py-3"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/negocio/${business.slug}`}
                          className="font-semibold hover:underline"
                        >
                          {business.name}
                        </Link>
                        {business.city && (
                          <p className="text-sm text-muted-foreground">
                            {business.city}
                          </p>
                        )}
                      </div>
                      <Button
                        asChild
                        variant="outline"
                        className="h-12 bg-white px-5 text-base"
                      >
                        <a
                          href={`tel:${business.phone}`}
                          aria-label={`Ligar para ${business.name}`}
                        >
                          <Phone />
                          Ligar
                        </a>
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : (
              <p className="mt-10 rounded-2xl bg-muted p-5 leading-7">
                {hasCategory
                  ? `Ainda não há ${businessesLabel} na Montra, por isso o pedido pode ficar sem resposta.`
                  : "Ainda temos poucos negócios deste serviço na Montra, por isso o pedido pode ficar sem resposta."}
              </p>
            )}
          </div>

          <SentRequest />
        </div>
      </PageContainer>
    </main>
  );
}
