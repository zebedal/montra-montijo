import Link from "next/link";
import { Check, ChevronDown } from "lucide-react";

import PageContainer from "@/components/PageContainer";
import { Button } from "@/components/ui/button";

const STEPS = [
  {
    title: "Diz do que precisa",
    text: "Escolhe o serviço ou escreve por palavras suas. Pode juntar uma fotografia."
  },
  {
    title: "Segue para os negócios",
    text: "O pedido chega aos negócios do Montijo que fazem esse serviço. A Montra confirma os que parecem publicidade."
  },
  {
    title: "Quem puder ajudar fala consigo",
    text: "Podem ligar-lhe logo, ou vê primeiro quem tem interesse e escolhe. O preço e o trabalho são combinados entre os dois."
  }
];

const QUESTIONS = [
  {
    question: "Quanto custa fazer um pedido?",
    answer: "Nada. Não precisa de criar conta nem de pagar à Montra."
  },
  {
    question: "Quem vê o meu contacto?",
    answer:
      "Decide ao fazer o pedido: ou os negócios desse serviço que o recebem, ou só os que escolher depois. A Montra também o vê. Nunca fica público no site e, quando fechar o pedido, os negócios deixam de o ver."
  },
  {
    question: "Posso saber se alguém viu o pedido?",
    answer:
      "Sim. Depois de enviar, recebe um link só seu. Mostra a quantos negócios o pedido chegou e o nome dos que têm interesse ou vão falar consigo."
  },
  {
    question: "Porque é que alguns serviços não têm pedidos?",
    answer:
      "Só abrimos um serviço quando há um negócio que possa responder. Até lá, mostramos os telefones dos que estão na Montra."
  },
  {
    question: "Sou obrigado a contratar alguém?",
    answer: "Não. Pode comparar, escolher um negócio ou não escolher nenhum."
  },
  {
    question: "E se ninguém responder?",
    answer:
      "Ao fim de 24 horas, a página do pedido mostra-lhe outros contactos. Se deixou email, também o avisamos."
  },
  {
    question: "A Montra garante o trabalho?",
    answer:
      "Não. A Montra põe as pessoas em contacto. O preço, o pagamento e o trabalho são combinados com o negócio."
  }
];

const OWNER_POINTS = [
  "Recebe um email por cada pedido do serviço que faz e vê-os todos na área de cliente.",
  "Está incluído em todos os planos, também no Gratuito. Não paga por pedido nem por contacto.",
  "Responde diretamente ao cliente e só aos pedidos que lhe interessam."
];

export default function RequestExplainer() {
  return (
    <div className="bg-white">
      <PageContainer size="lg" className="py-14 sm:py-20">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Como funciona
        </h2>
        <ol className="mt-8 grid gap-8 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className="border-t-4 border-brand-primary pt-4"
            >
              <h3 className="text-lg font-bold">
                {index + 1}. {step.title}
              </h3>
              <p className="mt-2 leading-7 text-muted-foreground">
                {step.text}
              </p>
            </li>
          ))}
        </ol>

        <h2 className="mt-16 text-2xl font-bold tracking-tight sm:text-3xl">
          Perguntas frequentes
        </h2>
        <div className="mt-6 max-w-3xl divide-y border-y">
          {QUESTIONS.map(({ question, answer }) => (
            <details key={question} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
                {question}
                <ChevronDown
                  aria-hidden="true"
                  className="size-5 shrink-0 transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="pb-5 leading-7 text-muted-foreground">{answer}</p>
            </details>
          ))}
        </div>

        <section
          aria-labelledby="request-owners-title"
          className="mt-16 rounded-2xl bg-brand-mint p-6 sm:p-10"
        >
          <h2
            id="request-owners-title"
            className="text-2xl font-bold tracking-tight sm:text-3xl"
          >
            Tem um negócio?
          </h2>
          <ul className="mt-5 max-w-3xl space-y-3 leading-7">
            {OWNER_POINTS.map((point) => (
              <li key={point} className="flex gap-3">
                <Check
                  aria-hidden="true"
                  className="mt-1 size-5 shrink-0 text-green-700"
                />
                {point}
              </li>
            ))}
          </ul>
          <Button
            asChild
            variant="primary"
            className="mt-7 h-12 px-6 text-base font-semibold"
          >
            <Link href="/criar-negocio">Criar página grátis</Link>
          </Button>
        </section>
      </PageContainer>
    </div>
  );
}
