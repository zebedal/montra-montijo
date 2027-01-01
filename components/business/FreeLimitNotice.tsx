import Link from "next/link";
import { Info } from "lucide-react";

import { formatFreeBusinesses } from "@/lib/free-business-limit";

export function FreeLimitNotice() {
  return (
    <div
      role="note"
      className="mx-auto mb-8 flex w-full max-w-3xl items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm leading-6 text-amber-950"
    >
      <Info className="mt-0.5 size-5 shrink-0" />

      <div>
        <p className="font-semibold">
          Este negócio precisa de um plano pago
        </p>
        <p className="mt-1">
          A sua conta já atingiu o limite de {formatFreeBusinesses()}. Pode
          publicar este com o Plano Destaque ou Premium, a partir de
          4,99&nbsp;€ por mês e sem fidelização. Se tiver dúvidas,{" "}
          <Link href="/contactos" className="font-medium underline">
            fale connosco
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
