"use client";

import { type FormEvent, useState } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AppInterestForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [wantsToTest, setWantsToTest] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    setStatus("sending");
    setError(null);

    try {
      const response = await fetch("/api/app-interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          website: form.get("website"),
          wantsToTest
        })
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(body?.error ?? "Não foi possível guardar o email. Tente novamente.");
        setStatus("idle");
        return;
      }

      setStatus("done");
    } catch {
      setError("Sem ligação à internet. Tente novamente.");
      setStatus("idle");
    }
  }

  if (status === "done") {
    return (
      <div role="status" className="rounded-2xl border bg-white p-6">
        <p className="text-lg font-semibold text-brand-ink">Está na lista.</p>
        <p className="mt-1 text-muted-foreground">
          Enviamos-lhe um email quando a app sair.
          {wantsToTest &&
            " Antes disso, podemos enviar-lhe um convite para a experimentar no Android."}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="relative rounded-2xl border bg-white p-5 sm:p-6"
    >
      <Label htmlFor="app-email" className="text-base font-semibold">
        Avisem-me quando sair
      </Label>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row">
        <Input
          id="app-email"
          name="email"
          type="email"
          required
          maxLength={160}
          autoComplete="email"
          placeholder="O seu email"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "app-error" : "app-note"}
          className="h-11 border-brand-ink/20 bg-white px-4"
        />
        <Button
          type="submit"
          variant="primary"
          disabled={status === "sending"}
          className="h-11 px-6"
        >
          {status === "sending" ? "A guardar…" : "Avisar-me"}
        </Button>
      </div>

      {error && (
        <p id="app-error" role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="mt-4 flex items-start gap-3">
        <Checkbox
          id="app-test"
          checked={wantsToTest}
          onCheckedChange={(checked) => setWantsToTest(checked === true)}
          className="mt-0.5 border-brand-ink/40 bg-white data-checked:border-brand-primary data-checked:bg-brand-primary"
        />
        <Label htmlFor="app-test" className="block leading-5 font-normal">
          Tenho Android e quero experimentar a app antes de sair. Podem
          convidar-me por email.
        </Label>
      </div>

      {/* Só os robôs o veem e preenchem. */}
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label htmlFor="app-website">Não preencher</label>
        <input id="app-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <p id="app-note" className="mt-4 text-sm text-muted-foreground">
        Usamos o seu email só para isto e apagamo-lo depois do lançamento. Veja a{" "}
        <Link
          href="/politica-de-privacidade"
          className="font-medium text-brand-primary hover:underline"
        >
          Política de Privacidade
        </Link>
        .
      </p>
    </form>
  );
}
