import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import InstitutionalPage from "@/components/institucional/InstitucionalPage";
import { getLegalOwner } from "@/lib/legal-owner";
import { MONTRA_EMAIL } from "@/lib/montra-email";
import { TERRA } from "@/lib/terra";

// Tem a morada de uma pessoa: fica fora do Google e do sitemap. Não a bloqueies
// em robots.ts, porque assim o Google não chegava a ler este pedido.
export const metadata: Metadata = {
  title: "Informação legal",
  description: `Quem é responsável pela ${TERRA.siteName} e como contactar.`,
  alternates: { canonical: "/informacao-legal" },
  robots: { index: false, follow: false, noarchive: true, nosnippet: true }
};

const linkClass = "font-medium text-primary hover:underline";

export default function LegalInformationPage() {
  const owner = getLegalOwner();

  if (!owner) {
    notFound();
  }

  const details = [
    { label: "Nome", value: owner.name },
    { label: "NIF", value: owner.taxId },
    { label: "Morada", value: owner.address }
  ];

  return (
    <InstitutionalPage
      eyebrow="Quem somos"
      title="Informação legal"
      description={`Os dados de quem é responsável pela ${TERRA.siteName} e vende os planos pagos.`}
    >
      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">Responsável</h2>

        <dl className="space-y-3 rounded-xl border bg-muted/20 p-5">
          {details.map(({ label, value }) => (
            <div key={label} className="sm:flex sm:gap-4">
              <dt className="font-semibold sm:w-24 sm:shrink-0">{label}</dt>
              <dd className="text-muted-foreground">{value}</dd>
            </div>
          ))}
          <div className="sm:flex sm:gap-4">
            <dt className="font-semibold sm:w-24 sm:shrink-0">Email</dt>
            <dd>
              <a href={`mailto:${MONTRA_EMAIL}`} className={linkClass}>
                {MONTRA_EMAIL}
              </a>
            </dd>
          </div>
        </dl>

        <p className="text-muted-foreground">
          A morada serve para correspondência. Não há atendimento ao público:
          para falar connosco, escreva para o email.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">Condições</h2>

        <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
          <li>
            <Link href="/termos-e-condicoes#planos-pagos" className={linkClass}>
              Compra, pagamento e ativação dos planos
            </Link>
          </li>
          <li>
            <Link href="/termos-e-condicoes#cancelamento" className={linkClass}>
              Cancelamento e reembolso
            </Link>
          </li>
          <li>
            <Link href="/termos-e-condicoes#litigios" className={linkClass}>
              Reclamações e centros de arbitragem
            </Link>
          </li>
          <li>
            <Link href="/politica-de-privacidade" className={linkClass}>
              Proteção de dados
            </Link>
          </li>
        </ul>
      </section>
    </InstitutionalPage>
  );
}
