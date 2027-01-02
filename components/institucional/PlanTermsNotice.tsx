import Link from "next/link";

/** As condições têm de estar à vista antes do pagamento. */
export default function PlanTermsNotice({ className = "" }: { className?: string }) {
  return (
    <p className={`text-center text-sm text-muted-foreground ${className}`}>
      Os planos pagos renovam todos os meses até cancelar. Ao ativar um, aceita
      os{" "}
      <Link
        href="/termos-e-condicoes#planos-pagos"
        target="_blank"
        className="font-medium underline underline-offset-2 hover:text-foreground"
      >
        Termos e Condições
      </Link>
      , com as regras de cancelamento e reembolso.
    </p>
  );
}
