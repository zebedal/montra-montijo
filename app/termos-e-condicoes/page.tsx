import type { Metadata } from "next";
import Link from "next/link";

import InstitutionalPage from "@/components/institucional/InstitucionalPage";
import { areServiceRequestsEnabled } from "@/lib/service-request";
import { formatFreeBusinesses } from "@/lib/free-business-limit";
import { getLegalOwner } from "@/lib/legal-owner";
import { OF_COVERED_AREA } from "@/lib/neighbours";
import { areStorePurchasesOpen } from "@/lib/store/getStoreSubscriptions";
import { TERRA } from "@/lib/terra";
import { MONTRA_EMAIL } from "@/lib/montra-email";

export const metadata: Metadata = {
  title: "Termos e Condições",
  description:
    `Consulte as regras de utilização da plataforma ${TERRA.siteName} e as condições aplicáveis aos negócios publicados.`,
  alternates: {
    canonical: "/termos-e-condicoes"
  }
};

const linkClass = "font-medium text-primary hover:underline";

export default function TermsPage() {
  // Só entra nos termos quando os pedidos abrirem ao público.
  const hasServiceRequests = areServiceRequestsEnabled();
  const hasStorePurchases = areStorePurchasesOpen();
  const hasLegalPage = getLegalOwner() !== null;
  const contactEmail = MONTRA_EMAIL;

  return (
    <InstitutionalPage
      eyebrow="Condições de utilização"
      title="Termos e Condições"
      description={`Estes termos regulam o acesso e a utilização da ${TERRA.siteName}.`}
    >
      <p className="text-sm text-muted-foreground">
        Última atualização: 2 de janeiro de 2027
      </p>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          1. Objeto da plataforma
        </h2>

        <p className="text-muted-foreground">
          A {TERRA.siteName} é uma plataforma digital destinada à divulgação e
          descoberta de negócios, estabelecimentos, profissionais e serviços{" "}
          {OF_COVERED_AREA}.
        </p>

        <p className="text-muted-foreground">
          A plataforma permite consultar informação pública, pesquisar negócios,
          guardar favoritos e, mediante criação de conta, publicar e gerir
          páginas de negócios.
        </p>

        {hasLegalPage && (
          <p className="text-muted-foreground">
            O nome, o NIF e a morada de quem é responsável pelo site estão na{" "}
            <Link href="/informacao-legal" className={linkClass}>
              informação legal
            </Link>
            .
          </p>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          2. Criação e utilização da conta
        </h2>

        <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
          <li>
            O utilizador deve fornecer informação verdadeira, atual e completa.
          </li>
          <li>
            O utilizador é responsável pela confidencialidade das suas
            credenciais.
          </li>
          <li>
            A conta não deve ser utilizada para fins ilícitos, fraudulentos ou
            que prejudiquem terceiros.
          </li>
          <li>
            A {TERRA.siteName} poderá suspender contas quando existam indícios de
            abuso, fraude ou incumprimento destes termos.
          </li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          3. Publicação de negócios
        </h2>

        <p className="text-muted-foreground">
          Ao publicar um negócio, o utilizador declara que tem legitimidade para
          representar o estabelecimento ou entidade e para disponibilizar os
          conteúdos enviados.
        </p>

        <p className="text-muted-foreground">
          O utilizador é responsável pela exatidão, legalidade e atualização dos
          dados, imagens, contactos, horários, descrições e restantes conteúdos
          publicados.
        </p>

        <p className="text-muted-foreground">
          A {TERRA.siteName} poderá corrigir formatação, ocultar ou remover
          conteúdos manifestamente incorretos, ilegais, duplicados, ofensivos,
          enganosos ou incompatíveis com a finalidade da plataforma.
        </p>

        <p className="text-muted-foreground">
          Cada conta pode criar até {formatFreeBusinesses()}. Os negócios com
          plano pago não contam para este limite. Quando um plano pago termina,
          o negócio passa a gratuito e mantém-se publicado, mesmo que a conta
          fique acima do limite.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          4. Conteúdos e direitos de utilização
        </h2>

        <p className="text-muted-foreground">
          O utilizador mantém os direitos que detenha sobre os conteúdos
          submetidos, mas concede à {TERRA.siteName} uma autorização não exclusiva
          para os armazenar, reproduzir, adaptar ao formato da plataforma e
          apresentar publicamente enquanto a respetiva página permanecer ativa.
        </p>

        <p className="text-muted-foreground">
          O utilizador não deve publicar conteúdos protegidos por direitos de
          terceiros sem a necessária autorização.
        </p>
      </section>

      <section id="planos-pagos" className="scroll-mt-28 space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          5. Planos pagos
        </h2>

        <p className="text-muted-foreground">
          Os planos pagos, Destaque e Premium, destinam-se a quem tem um negócio ou uma atividade profissional. Cada plano vale para um só negócio. O que inclui e o preço estão na{" "}
          <Link href="/plano-destaque" className={linkClass}>
            página dos planos
          </Link>{" "}
          e voltam a aparecer antes de pagar.
        </p>

        <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
          <li>
            <strong>Compra:</strong> escolhe o plano, preenche os dados de faturação e confirma o pagamento na página segura da Stripe. Até confirmar, pode voltar atrás e corrigir os dados.
          </li>
          <li>
            <strong>Preço:</strong> os preços apresentados são finais e por mês. Não há fidelização nem custos de adesão.
          </li>
          <li>
            <strong>Pagamento:</strong> é cobrado no início de cada mês do plano e renova automaticamente até cancelar. Não guardamos os dados completos do seu cartão.
          </li>
          <li>
            <strong>Ativação:</strong> é um serviço digital, sem entregas. O plano fica ativo logo que o pagamento é aceite e recebe a confirmação por email. Se não ficar ativo em 24 horas, escreva-nos.
          </li>
          <li>
            <strong>Fatura:</strong> cada pagamento dá origem a uma fatura-recibo, com os dados que indicou.
          </li>
        </ul>

        <p className="text-muted-foreground">
          Se uma cobrança falhar, avisamos por email e a Stripe volta a tentar. Se o pagamento não for regularizado, o plano termina e a página continua publicada no plano Gratuito.
        </p>

        {hasStorePurchases && (
          <p className="text-muted-foreground">
            <strong>Compra na app:</strong> os planos também se compram na app. Nesse caso, quem cobra, renova e emite o comprovativo é a App Store ou a Google Play, com a conta que tem no telemóvel. O plano fica ativo na app e no site. Um negócio não pode ter os dois pagamentos ao mesmo tempo.
          </p>
        )}

        <p className="text-muted-foreground">
          Se o preço de um plano mudar, avisamos por email com pelo menos 30 dias de antecedência. O novo preço só se aplica às renovações seguintes e pode cancelar antes disso.
        </p>

        <p className="text-muted-foreground">
          O mês de Destaque que oferecemos a alguns negócios não tem cobranças nem renovação. No fim, a página volta ao plano Gratuito.
        </p>
      </section>

      <section id="cancelamento" className="scroll-mt-28 space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          6. Cancelamento e reembolso
        </h2>

        <p className="text-muted-foreground">
          Pode cancelar quando quiser, na{" "}
          <Link
            href="/area-cliente"
            prefetch={false}
            className={linkClass}
          >
            área de cliente
          </Link>{" "}
          ou por email. Não há mais cobranças e o plano continua ativo até ao fim do mês já pago. Depois, a página passa ao plano Gratuito e continua publicada.
        </p>

        {hasStorePurchases && (
          <p className="text-muted-foreground">
            <strong>Se comprou na app,</strong> cancele nas subscrições do telemóvel: nós não o podemos fazer por si. Os reembolsos pedem-se à App Store ou à Google Play e seguem as regras delas, sem tirar os direitos que a lei lhe dá. O que se segue aplica-se às compras no site.
          </p>
        )}

        <p className="text-muted-foreground">
          <strong>Primeiros 14 dias.</strong> Se o plano não lhe servir, peça o reembolso nos 14 dias seguintes ao primeiro pagamento e devolvemos o valor todo, sem ter de explicar porquê. O plano termina nesse momento. Vale uma vez por negócio.
        </p>

        <p className="text-muted-foreground">
          Depois disso, não devolvemos os dias que faltam do mês em curso, mesmo que apague o negócio ou a conta, exceto quando:
        </p>

        <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
          <li>
            houve uma cobrança repetida ou de valor errado;
          </li>
          <li>
            o plano não funcionou por falha nossa: devolvemos a parte do tempo em que não o pôde usar;
          </li>
          <li>
            deixámos de prestar o serviço: devolvemos os dias pagos que faltavam;
          </li>
          <li>
            a lei dê direito a isso.
          </li>
        </ul>

        <p className="text-muted-foreground">
          Se passar do Destaque para o Premium, paga só a diferença pelos dias que faltam. Se passar do Premium para o Destaque, o que pagou a mais é descontado nas mensalidades seguintes.
        </p>

        <p className="text-muted-foreground">
          Para pedir um reembolso, escreva para{" "}
          <a href={`mailto:${contactEmail}`} className={linkClass}>
            {contactEmail}
          </a>{" "}
          e diga o nome do negócio. Devolvemos o dinheiro pelo mesmo meio de pagamento, no máximo 14 dias depois do pedido.
        </p>

        <p className="text-muted-foreground">
          Se comprar como consumidor, para uso não profissional, mantém todos os direitos que a lei lhe dá, incluindo o de desistir da compra em 14 dias.
        </p>
      </section>

      <section id="ordem" className="scroll-mt-28 space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          7. Ordem dos negócios no site
        </h2>

        <p className="text-muted-foreground">
          O plano influencia a ordem em que os negócios aparecem:
        </p>

        <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
          <li>
            nas listas e categorias, primeiro os Premium, depois os Destaque e por fim os Gratuitos. Dentro do mesmo plano, conta a data de criação ou o nome;
          </li>
          <li>
            na pesquisa, conta primeiro a relação com o que foi procurado. O plano só desempata;
          </li>
          <li>
            na página inicial, há espaços próprios para os negócios com plano pago e para as campanhas do Premium;
          </li>
          <li>
            em “Perto de mim”, conta só a distância.
          </li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          8. Informação apresentada
        </h2>

        <p className="text-muted-foreground">
          Procuramos manter a informação correta e atual, mas não garantimos que
          todos os conteúdos fornecidos pelos negócios estejam permanentemente
          completos, exatos ou atualizados.
        </p>

        <p className="text-muted-foreground">
          Antes de deslocações, compras, reservas ou decisões relevantes, o
          utilizador deve confirmar diretamente com o negócio os horários,
          preços, disponibilidade e restantes condições.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          9. Limitação de responsabilidade
        </h2>

        <p className="text-muted-foreground">
          A {TERRA.siteName} funciona como plataforma de divulgação e não é parte
          nas relações comerciais estabelecidas entre utilizadores e negócios.
        </p>

        <p className="text-muted-foreground">
          Na medida permitida pela lei, não nos responsabilizamos por atos,
          omissões, produtos, serviços, preços ou informações fornecidas por
          terceiros.
        </p>
      </section>

      <section id="suspensao" className="scroll-mt-28 space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          10. Suspensão e fim do serviço
        </h2>

        <p className="text-muted-foreground">
          Podemos limitar, ocultar ou retirar uma página, ou suspender uma conta, quando exista fraude, abuso, conteúdo ilegal ou enganoso, falta de legitimidade para representar o negócio ou outro incumprimento destes termos.
        </p>

        <p className="text-muted-foreground">
          Nesse caso, explicamos o motivo por email, o mais tardar quando a medida começa, e pode responder para esclarecer a situação. Se nos tivermos enganado, repomos a página. Para fechar de vez a conta de um negócio, avisamos com pelo menos 30 dias de antecedência, exceto quando a lei obrigue a agir antes ou o incumprimento seja repetido.
        </p>
      </section>

      {hasServiceRequests && (
        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-tight">
            11. Pedidos de serviço
          </h2>

          <p className="text-muted-foreground">
            Fazer um pedido é grátis e não obriga a contratar ninguém. A {TERRA.siteName}{" "}
            envia-o aos negócios desse serviço, mas não garante respostas
            nem avalia os negócios. O preço, o trabalho e o pagamento são
            combinados diretamente entre quem pede e o negócio.
          </p>

          <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
            <li>
              Quem pede deve indicar dados verdadeiros e os seus próprios
              contactos, e não pode usar os pedidos para publicidade ou fins
              ilícitos.
            </li>
            <li>
              O negócio só pode usar os dados que recebe para responder a esse
              pedido. Não os pode juntar a listas de contactos nem passar a
              terceiros.
            </li>
            <li>
              Podemos limitar ou apagar pedidos, e deixar de os enviar a um
              negócio, quando existam indícios de abuso.
            </li>
          </ul>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          {hasServiceRequests ? 12 : 11}. Eliminação da conta e dos negócios
        </h2>

        <p className="text-muted-foreground">
          O utilizador pode eliminar negócios e a própria conta através da área
          de cliente, sujeito à resolução prévia de subscrições, pagamentos ou
          outras obrigações pendentes.
        </p>

        <p className="text-muted-foreground">
          Enquanto tiver a página, vê na área de cliente os dados dela e as
          estatísticas incluídas no seu plano. Ao apagá-la, deixa de ter acesso
          a esses dados. O que guardamos depois disso está na{" "}
          <Link href="/politica-de-privacidade" className={linkClass}>
            Política de Privacidade
          </Link>
          .
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          {hasServiceRequests ? 13 : 12}. Alterações aos termos
        </h2>

        <p className="text-muted-foreground">
          Estes termos podem ser atualizados para refletir alterações legais,
          técnicas ou funcionais. As versões atualizadas serão publicadas nesta
          página com indicação da respetiva data.
        </p>

        <p className="text-muted-foreground">
          Se uma alteração afetar os negócios publicados, avisamos os donos por
          email com pelo menos 15 dias de antecedência. Quem não concordar pode
          cancelar o plano ou apagar a página antes dessa data.
        </p>
      </section>

      <section id="litigios" className="scroll-mt-28 space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          {hasServiceRequests ? 14 : 13}. Reclamações e litígios
        </h2>

        <p className="text-muted-foreground">
          Se alguma coisa correr mal, escreva primeiro para{" "}
          <a href={`mailto:${contactEmail}`} className={linkClass}>
            {contactEmail}
          </a>
          . Respondemos no máximo em 15 dias úteis.
        </p>

        <p className="text-muted-foreground">
          A {TERRA.siteName} não aderiu a nenhum centro de arbitragem. Mesmo assim, se for consumidor, pode levar um conflito de consumo até 5000&nbsp;€ a um centro de arbitragem autorizado, e somos obrigados a aceitar. Veja o da sua zona na{" "}
          <a
            href="https://www.consumidor.gov.pt/ral-mapa-e-lista-de-entidades"
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            lista da Direção-Geral do Consumidor
          </a>
          .
        </p>

        <p className="text-muted-foreground">
          Os centros de arbitragem de consumo não tratam de compras feitas para um negócio. Nesses casos, se não chegarmos a acordo, decidem os tribunais portugueses. A estes termos aplica-se a lei portuguesa.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          {hasServiceRequests ? 15 : 14}. Contacto
        </h2>

        <p className="text-muted-foreground">
          Para questões relacionadas com estes termos, contacte{" "}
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
