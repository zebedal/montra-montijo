import type { Metadata } from "next";

import QuoteRequestsInbox from "@/components/area-cliente/QuoteRequestsInbox";
import ReceivedRequests from "@/components/service-requests/ReceivedRequests";
import { getCurrentUser } from "@/lib/auth/getCurrentUser";
import { getReceivedRequests } from "@/lib/queries/service-requests";
import { getMyQuoteRequests } from "@/lib/queries/getMyQuoteRequests";
import {
  areServiceRequestsEnabled,
  isServiceRequestTest
} from "@/lib/service-request";

export const metadata: Metadata = {
  title: "Pedidos de orçamento"
};

export default async function QuoteRequestsPage() {
  const requests = await getMyQuoteRequests();

  if (areServiceRequestsEnabled()) {
    const user = await getCurrentUser();
    const serviceRequests = await getReceivedRequests(user.id);

    return (
      <div className="space-y-10">
        <header>
          <h1 className="text-3xl font-bold">Pedidos recebidos</h1>
          <p className="mt-2 text-muted-foreground">
            Veja e responda aqui a todos os pedidos que chegam aos seus
            negócios.
          </p>
        </header>
        <section aria-labelledby="service-requests-title">
          <h2 id="service-requests-title" className="text-xl font-bold">
            Pedidos de serviço
          </h2>
          {isServiceRequestTest() && (
            <p className="mt-1 text-sm text-muted-foreground">
              Versão de teste: aqui só aparecem pedidos de experiência. Os
              orçamentos em baixo são reais.
            </p>
          )}
          <div className="mt-4">
            <ReceivedRequests requests={serviceRequests} />
          </div>
        </section>
        <section aria-labelledby="quote-requests-title">
          <h2 id="quote-requests-title" className="mb-4 text-xl font-bold">
            Orçamentos pedidos na sua página
          </h2>
          <QuoteRequestsInbox initialRequests={requests} />
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold">Pedidos de orçamento</h1>
        <p className="mt-2 text-muted-foreground">
          Consulte e acompanhe os pedidos recebidos através das páginas dos seus
          negócios.
        </p>
      </header>
      <QuoteRequestsInbox initialRequests={requests} />
    </div>
  );
}
