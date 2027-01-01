"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Plus, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { trackAnalyticsEvent } from "@/lib/analytics/trackAnalyticsEvent";
import { supabase } from "@/lib/supabase/client";
import { TERRA } from "@/lib/terra";
import { WELCOME_CLOSED_KEY } from "@/lib/welcome";
import { Routes } from "@/types";

export default function WelcomeMessage() {
  const router = useRouter();
  const [isClosed, setIsClosed] = useState(false);

  async function close() {
    setIsClosed(true);

    // Fica na conta, para não voltar a aparecer noutro dispositivo.
    const { error } = await supabase.auth.updateUser({
      data: { [WELCOME_CLOSED_KEY]: new Date().toISOString() }
    });

    if (error) {
      console.error("Não foi possível guardar o fecho das boas-vindas:", error);
      return;
    }

    router.refresh();
  }

  if (isClosed) {
    return null;
  }

  return (
    <section
      aria-labelledby="welcome-title"
      className="relative rounded-2xl bg-brand-forest p-6 text-white sm:p-8"
    >
      <button
        type="button"
        onClick={close}
        aria-label="Fechar a mensagem de boas-vindas"
        className="absolute right-2 top-2 flex size-11 cursor-pointer items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/10 hover:text-white"
      >
        <X className="size-5" />
      </button>

      <h2
        id="welcome-title"
        className="pr-10 text-2xl font-bold tracking-tight sm:text-3xl"
      >
        Bem-vindo à {TERRA.siteName}
      </h2>

      <p className="mt-3 max-w-2xl text-pretty leading-7 text-white/85">
        A sua conta está pronta. Se tem um negócio, a página dele pode já
        existir, porque a Montra criou algumas. Se a encontrar, peça para ficar
        a geri-la. Se não, crie uma de graça.
      </p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Button
          asChild
          size="lg"
          className="bg-white text-brand-forest hover:bg-white/90"
        >
          <Link href="/search">
            <Search className="size-4" />
            Ver se já tem página
          </Link>
        </Button>

        <Button
          asChild
          size="lg"
          variant="outline"
          className="border-white/50 bg-transparent text-white hover:bg-white/10 hover:text-white"
        >
          <Link
            href={Routes.CRIAR_NEGOCIO}
            onClick={() =>
              trackAnalyticsEvent("business_registration_cta_click", {
                source: "client_area_welcome"
              })
            }
          >
            <Plus className="size-4" />
            Criar página grátis
          </Link>
        </Button>
      </div>
    </section>
  );
}
