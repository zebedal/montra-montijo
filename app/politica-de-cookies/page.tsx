import type { Metadata } from "next";
import Link from "next/link";

import InstitutionalPage from "@/components/institucional/InstitucionalPage";
import { TERRA } from "@/lib/terra";
import { MONTRA_EMAIL } from "@/lib/montra-email";

export const metadata: Metadata = {
  title: "Política de Cookies",
  description:
    `Consulte a informação sobre cookies e tecnologias semelhantes utilizadas pela ${TERRA.siteName}.`,
  alternates: {
    canonical: "/politica-de-cookies"
  }
};

export default function CookiesPolicyPage() {
  const contactEmail = MONTRA_EMAIL;

  return (
    <InstitutionalPage
      eyebrow="Tecnologias utilizadas"
      title="Política de Cookies"
      description={`Esta página explica o que são cookies e como podem ser utilizados na ${TERRA.siteName}.`}
    >
      <p className="text-sm text-muted-foreground">
        Última atualização: 30 de dezembro de 2026
      </p>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          1. O que são cookies?
        </h2>

        <p className="text-muted-foreground">
          Cookies são pequenos ficheiros guardados no navegador ou dispositivo
          quando visita um website. Podem ser utilizados para manter sessões,
          recordar preferências, proteger contas e compreender como a plataforma
          é utilizada.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          2. Cookies estritamente necessários
        </h2>

        <p className="text-muted-foreground">
          A {TERRA.siteName} pode utilizar cookies ou armazenamento equivalente
          necessários para:
        </p>

        <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
          <li>autenticar utilizadores;</li>
          <li>manter a sessão iniciada;</li>
          <li>proteger a plataforma contra utilização abusiva;</li>
          <li>concluir fluxos de segurança e pagamentos;</li>
          <li>guardar temporariamente estados técnicos da aplicação.</li>
        </ul>

        <p className="text-muted-foreground">
          Estes mecanismos são necessários ao funcionamento do serviço e não
          dependem normalmente de consentimento.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          3. Cookies opcionais
        </h2>

        <p className="text-muted-foreground">
          Utilizamos o Google Analytics 4 para compreender, de forma agregada,
          como a plataforma é utilizada, incluindo páginas visitadas, origem da
          visita, tipo de dispositivo e interações gerais com o site. Esta
          ferramenta só é ativada depois de o utilizador prestar consentimento.
        </p>

        <p className="text-muted-foreground">
          Pode aceitar ou recusar estes cookies no aviso apresentado no site e
          alterar posteriormente a sua escolha através da opção “Gerir cookies”
          no rodapé.
        </p>

        <p className="text-muted-foreground">
          Utilizamos também o Vercel Web Analytics para contar visitas. Esta
          ferramenta não utiliza cookies e, por isso, funciona sem depender da
          aceitação acima. Se escolher “Recusar”, deixa também de contar as suas
          visitas neste navegador. Saiba mais na{" "}
          <Link
            href="/politica-de-privacidade"
            className="font-medium text-primary hover:underline"
          >
            Política de Privacidade
          </Link>
          .
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          4. Armazenamento local
        </h2>

        <p className="text-muted-foreground">
          A plataforma poderá utilizar o armazenamento local do navegador para
          guardar informação estritamente técnica, como o identificador
          temporário de um processo de pagamento ou publicação em curso, os dados
          do formulário de criação enquanto entra ou cria conta (até 7 dias), e a
          sua escolha sobre as estatísticas.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          5. Gestão no navegador
        </h2>

        <p className="text-muted-foreground">
          A maioria dos navegadores permite consultar, eliminar ou bloquear
          cookies através das respetivas definições. O bloqueio de cookies
          necessários poderá impedir o início de sessão ou o funcionamento de
          algumas áreas da plataforma.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">6. Contacto</h2>

        <p className="text-muted-foreground">
          Para esclarecimentos sobre esta política, contacte{" "}
          <a
            href={`mailto:${contactEmail}`}
            className="font-medium text-primary hover:underline"
          >
            {contactEmail}
          </a>
          .
        </p>
      </section>
    </InstitutionalPage>
  );
}
