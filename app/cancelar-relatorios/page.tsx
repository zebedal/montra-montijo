import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { verifyMonthlyReportUnsubscribeToken } from "@/lib/resend/monthlyReportPreferences";
import { MONTRA_EMAIL } from "@/lib/montra-email";
import { TERRA } from "@/lib/terra";
import { Routes } from "@/types";

export const metadata: Metadata = {
  title: "Cancelar relatórios mensais",
  robots: {
    index: false,
    follow: false
  }
};

type CancelMonthlyReportsPageProps = {
  searchParams: Promise<{
    token?: string;
    status?: string;
  }>;
};

export default async function CancelMonthlyReportsPage({
  searchParams
}: CancelMonthlyReportsPageProps) {
  const { token = "", status } = await searchParams;

  if (status === "success") {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-20">
        <section className="w-full rounded-2xl border bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-semibold text-gray-950">
            Relatórios mensais cancelados
          </h1>
          <p className="mt-4 text-gray-600">
            Deixa de receber os relatórios e o lembrete para completar a página.
            Se mudar de ideias, pode voltar a ligá-los nas{" "}
            <Link className="underline" href={Routes.DEFINICOES}>
              definições da sua conta
            </Link>
            .
          </p>
          <Button asChild className="mt-8">
            <Link href="/">Voltar à {TERRA.siteName}</Link>
          </Button>
        </section>
      </main>
    );
  }

  if (status === "test") {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-20">
        <section className="w-full rounded-2xl border bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-semibold text-gray-950">
            Link do email de teste
          </h1>
          <p className="mt-4 text-gray-600">
            Este email era apenas um teste, por isso nenhuma preferência foi alterada.
          </p>
        </section>
      </main>
    );
  }

  let validToken = false;

  try {
    validToken = Boolean(token && verifyMonthlyReportUnsubscribeToken(token));
  } catch (error) {
    console.error("Erro ao validar página de cancelamento:", error);
  }

  if (status === "invalid" || status === "error" || !validToken) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-20">
        <section className="w-full rounded-2xl border bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-semibold text-gray-950">
            Não foi possível cancelar os relatórios
          </h1>
          <p className="mt-4 text-gray-600">
            O link é inválido ou expirou. Pode desligá-los nas{" "}
            <Link className="underline" href={Routes.DEFINICOES}>
              definições da sua conta
            </Link>{" "}
            ou escrever-nos para{" "}
            <a className="underline" href={`mailto:${MONTRA_EMAIL}`}>
              {MONTRA_EMAIL}
            </a>
            .
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-20">
      <section className="w-full rounded-2xl border bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-semibold text-gray-950">
          Cancelar relatórios mensais?
        </h1>
        <p className="mt-4 text-gray-600">
          Deixa de receber por email os resumos mensais dos seus negócios e o
          lembrete para completar a página. Os avisos sobre pagamentos, pedidos
          e a sua conta continuam.
        </p>

        <form
          action="/api/email-preferences/monthly-reports/unsubscribe"
          method="post"
          className="mt-8"
        >
          <input type="hidden" name="token" value={token} />
          <Button type="submit" variant="destructive">
            Confirmar cancelamento
          </Button>
        </form>
      </section>
    </main>
  );
}
