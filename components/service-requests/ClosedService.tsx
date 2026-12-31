import Link from "next/link";

import BusinessPhones from "@/components/service-requests/BusinessPhones";
import { Button } from "@/components/ui/button";
import {
  getServiceBusinessesLabel,
  type RequestService
} from "@/lib/service-request";
import {
  MIN_BUSINESSES_TO_OPEN,
  type RequestBusinessOption
} from "@/lib/service-request-routing";

type Props = {
  service: RequestService;
  businesses: RequestBusinessOption[];
  onTryExamples: () => void;
};

/** Sem negócios que cheguem para receber, mais vale ligar já do que esperar. */
export default function ClosedService({
  service,
  businesses,
  onTryExamples
}: Props) {
  const withPhone = businesses.filter(({ phone }) => phone).slice(0, 8);
  const label = getServiceBusinessesLabel(service);

  return (
    <section aria-live="polite">
      {withPhone.length > 0 ? (
        <>
          <h3 className="text-lg font-bold">
            Neste serviço, ligue diretamente
          </h3>
          <p className="mt-1 leading-7 text-muted-foreground">
            Ainda não aceitamos pedidos, mas estes {label} estão na Montra.
          </p>
          <BusinessPhones businesses={withPhone} />
        </>
      ) : (
        <>
          <h3 className="text-lg font-bold">
            Ainda não aceitamos pedidos deste serviço
          </h3>
          <p className="mt-1 leading-7 text-muted-foreground">
            Não temos {label} na Montra. Faz este serviço?{" "}
            <Link
              href="/criar-negocio"
              className="font-semibold text-green-800 underline underline-offset-4"
            >
              Crie a sua página grátis
            </Link>
            .
          </p>
        </>
      )}

      <div className="mt-7 rounded-xl border border-dashed border-brand-ink/30 p-4 text-sm leading-6">
        <p>
          <strong>Versão de teste.</strong> No site público, o formulário só
          abre quando o serviço tiver {MIN_BUSINESSES_TO_OPEN} negócios com
          dono. Hoje tem{" "}
          {businesses.filter(({ canReceive }) => canReceive).length}.
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-3 h-11 bg-white px-5"
          onClick={onTryExamples}
        >
          Continuar com negócios inventados
        </Button>
      </div>
    </section>
  );
}
