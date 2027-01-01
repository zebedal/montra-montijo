import Link from "next/link";

import BusinessPhones from "@/components/service-requests/BusinessPhones";
import { Button } from "@/components/ui/button";
import {
  getServiceBusinessesLabel,
  type RequestService
} from "@/lib/service-request";
import type { RequestBusinessOption } from "@/lib/service-request-routing";

type Props = {
  service: RequestService;
  businesses: RequestBusinessOption[];
  /** Só na versão de teste. */
  onTryUnowned?: () => void;
};

/** Sem negócios que cheguem para receber, mais vale ligar já do que esperar. */
export default function ClosedService({
  service,
  businesses,
  onTryUnowned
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

      {onTryUnowned && businesses.length > 0 && (
        <div className="mt-7 rounded-xl border border-dashed border-brand-ink/30 p-4 text-sm leading-6">
          <p>
            <strong>Versão de teste.</strong> Este serviço ainda não tem nenhum
            negócio com dono. No site público, o formulário só abre quando tiver
            um.
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-3 h-11 bg-white px-5"
            onClick={onTryUnowned}
          >
            Experimentar com negócios sem dono
          </Button>
        </div>
      )}
    </section>
  );
}
