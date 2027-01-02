import type { Metadata } from "next";

import InstitutionalPage from "@/components/institucional/InstitucionalPage";
import { APP_RETURN_PATH, getAndroidReturnUrl } from "@/lib/mobile-app";
import { getSiteUrl } from "@/lib/site-url";

export const metadata: Metadata = {
  title: "Voltar à app",
  robots: { index: false, follow: false },
  referrer: "no-referrer"
};

type Props = { searchParams: Promise<Record<string, string | string[]>> };

/**
 * Só aparece se o telemóvel não abrir a app sozinho depois do Google. O código
 * que vem no endereço não serve a mais ninguém: o segredo ficou na app.
 */
export default async function AppReturnPage({ searchParams }: Props) {
  const url = new URL(APP_RETURN_PATH, getSiteUrl());
  for (const name of ["code", "error"]) {
    const value = (await searchParams)[name];
    if (typeof value === "string") url.searchParams.set(name, value);
  }

  return (
    <InstitutionalPage
      title="Volte à app"
      description="A sua conta Google foi confirmada. Falta voltar à app para entrar."
    >
      <p>
        <a
          href={getAndroidReturnUrl(url)}
          className="inline-flex min-h-11 items-center rounded-lg bg-primary px-5 font-semibold text-primary-foreground"
        >
          Abrir a app
        </a>
      </p>
      <p>
        Se o botão não funcionar, feche esta página, volte à app e toque outra
        vez em «Continuar com o Google».
      </p>
    </InstitutionalPage>
  );
}
