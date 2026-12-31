import Link from "next/link";
import { Check, ChevronDown } from "lucide-react";

import PageContainer from "@/components/PageContainer";
import { Button } from "@/components/ui/button";

const STEPS = [
  {
    title: "Escreve o que precisa",
    text: "O serviço, a zona e o seu telefone. Pode juntar uma fotografia."
  },
  {
    title: "Escolhe quem recebe",
    text: "Até quatro negócios do concelho. A Montra lê o pedido antes de o passar."
  },
  {
    title: "Quem puder ajudar fala consigo",
    text: "Vê a quantos negócios chegou, quantos viram e quem vai falar consigo. O preço e o trabalho são combinados entre os dois."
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
      "A Montra e os negócios que escolheu. Não fica público no site. Quando fechar o pedido, os negócios deixam de o poder ver."
  },
  {
    question: "Posso saber se alguém viu o pedido?",
    answer:
      "Sim. Depois de enviar, recebe um link só seu. Mostra a quantos negócios o pedido chegou, quantos viram o seu contacto e o nome dos que disseram que vão falar consigo."
  },
  {
    question: "Porque é que alguns serviços não têm pedidos?",
    answer:
      "Só abrimos um serviço quando há negócios suficientes para responder. Até lá, mostramos os telefones dos que estão na Montra."
  },
  {
    question: "Sou obrigado a aceitar um orçamento?",
    answer:
      "Não. Pode comparar, escolher um negócio ou não escolher nenhum."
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
  "Os clientes escolhem quem recebe o pedido. Se for o seu negócio, avisamos por email.",
  "Está incluído em todos os planos, também no Gratuito. Não paga por pedido nem por contacto.",
  "Responde diretamente ao cliente e só aos pedidos que lhe interessam."
];

export default function RequestExplainer() {
  return (
    <div className="border-t border-brand-line bg-white">
      <PageContainer size="lg" className="py-14 sm:py-20">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Como funciona
        </h2>
        <ol className="mt-8 grid gap-8 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="border-t-4 border-brand-primary pt-4">
              <h3 className="text-lg font-bold">
                {index + 1}. {step.title}
              </h3>
              <p className="mt-2 leading-7 text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>

        <h2 className="mt-16 text-2xl font-bold tracking-tight sm:text-3xl">
          Perguntas frequentes
        </h2>
        <div className="mt-6 max-w-3xl divide-y divide-brand-line border-y border-brand-line">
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
