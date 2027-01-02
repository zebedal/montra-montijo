import type { Metadata } from "next";
import Link from "next/link";

import InstitutionalPage from "@/components/institucional/InstitucionalPage";
import { MONTRA_EMAIL } from "@/lib/montra-email";
import { TERRA } from "@/lib/terra";

// A Google Play exige uma página pública que explique como apagar a conta.
export const metadata: Metadata = {
  title: "Apagar a conta",
  description: `Como apagar a sua conta da ${TERRA.siteName}, no site ou na app, e o que acontece aos seus dados.`,
  alternates: { canonical: "/apagar-conta" }
};

const linkClass = "font-medium text-primary hover:underline";

export default function DeleteAccountPage() {
  return (
    <InstitutionalPage
      eyebrow="A sua conta"
      title="Apagar a conta"
      description={`A conta da ${TERRA.siteName} é a mesma no site e na app. Apaga-se num dos dois e desaparece de ambos.`}
    >
      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">No site</h2>
        <ol className="list-decimal space-y-2 pl-6 text-muted-foreground">
          <li>
            Entre na área de cliente e abra as{" "}
            <Link href="/area-cliente/definicoes" className={linkClass}>
              definições da conta
            </Link>
            .
          </li>
          <li>Ao fundo, escolha “Eliminar conta” e confirme.</li>
        </ol>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">Na app</h2>
        <ol className="list-decimal space-y-2 pl-6 text-muted-foreground">
          <li>Abra o separador “Conta”.</li>
          <li>Escolha “Apagar a conta” e confirme.</li>
        </ol>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          Se não conseguir entrar
        </h2>
        <p className="text-muted-foreground">
          Envie um email para{" "}
          <a
            href={`mailto:${MONTRA_EMAIL}?subject=Apagar%20a%20conta`}
            className={linkClass}
          >
            {MONTRA_EMAIL}
          </a>
          , a partir do endereço da conta, a pedir que a apaguemos.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          O que é apagado
        </h2>
        <p className="text-muted-foreground">
          A conta, o perfil, os favoritos e os seus negócios, com as
          fotografias, os horários e tudo o que lhes juntou. Não dá para voltar
          atrás. Se tiver um plano pago com renovação ativa, cancele-a primeiro,
          na área de cliente do site. Se o comprou na app, cancele-o nas
          subscrições do telemóvel: só assim a loja deixa de cobrar.
        </p>
        <p className="text-muted-foreground">
          Se teve um plano pago, as faturas ficam guardadas durante o prazo que
          a lei obriga. O resto está na{" "}
          <Link href="/politica-de-privacidade" className={linkClass}>
            política de privacidade
          </Link>
          .
        </p>
      </section>
    </InstitutionalPage>
  );
}
