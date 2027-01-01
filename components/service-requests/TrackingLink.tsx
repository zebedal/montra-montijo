"use client";

import { useState, type FormEvent } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Copy } from "lucide-react";
import { toast } from "sonner";

import {
  readRequest,
  readRequestAccess,
  saveRequest
} from "@/components/service-requests/draft-storage";
import {
  callRequestApi,
  getBusinessPath,
  getTrackingPath
} from "@/components/service-requests/request-api";
import { Button } from "@/components/ui/button";
import { getStepErrors, REQUEST_STEPS } from "@/lib/service-request";

/** Sem email, este ecrã é a única oportunidade de guardar o link. */
function TrackingLink() {
  const [request, setRequest] = useState(() => readRequest("sent"));
  const [access] = useState(readRequestAccess);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const hasEmail = Boolean(request?.email.trim());

  if (!request || !access) return null;
  const trackingPath = getTrackingPath(access.token);

  async function addEmail(event: FormEvent) {
    event.preventDefault();
    if (!request || !access) return;
    const next = { ...request, email: email.trim() };
    const message = next.email
      ? getStepErrors(REQUEST_STEPS.length, next).email
      : "Escreva o seu email.";
    setError(message ?? "");
    if (message) return;

    // No lançamento, a rota envia aqui o email de confirmação.
    const result = await callRequestApi("/tracking", {
      token: access.token,
      action: "add_email",
      email: next.email
    });
    if (result.error) {
      setError(result.error);
      return;
    }
    saveRequest("sent", next);
    setRequest(next);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(
        new URL(trackingPath, window.location.origin).toString()
      );
      toast.success("Link copiado.");
    } catch {
      toast.error("Não foi possível copiar. Abra o pedido e guarde a página.");
    }
  }

  return (
    <section className="mt-9 rounded-2xl bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-lg font-bold">Acompanhe o seu pedido</h2>
      <p className="mt-1 leading-7">
        {hasEmail
          ? request.contactMode === "choose"
            ? "É aqui que escolhe com quem quer falar. Também enviamos o link para o seu email."
            : `Também enviamos o link para ${request.email.trim()}.`
          : "É aqui que vê se alguém respondeu."}
      </p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <Button
          asChild
          variant="primary"
          className="h-12 px-6 text-base font-semibold"
        >
          <Link href={trackingPath}>
            Abrir o pedido
            <ArrowRight />
          </Link>
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-12 bg-white px-5 text-base"
          onClick={copyLink}
        >
          <Copy />
          Copiar link
        </Button>
      </div>
      {access.testBusinessToken && (
        <Link
          href={getBusinessPath(access.testBusinessToken)}
          className="mt-4 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
        >
          Versão de teste: abrir o pedido como negócio
        </Link>
      )}
      {!hasEmail && (
        <form noValidate onSubmit={addEmail} className="mt-6 border-t pt-5">
          <label htmlFor="tracking-email" className="font-semibold">
            Quer receber o link por email?
          </label>
          <p id="tracking-email-help" className="mt-1 text-sm leading-6">
            Também o avisamos quando houver resposta. Não é mostrado aos
            negócios.
          </p>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <input
              id="tracking-email"
              type="email"
              autoComplete="email"
              maxLength={160}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError("");
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={
                error ? "tracking-email-error" : "tracking-email-help"
              }
              className="h-12 min-w-0 shrink-0 rounded-xl sm:flex-1 sm:shrink border border-brand-ink/20 bg-white px-4 text-base outline-none focus-visible:border-green-600 focus-visible:ring-3 focus-visible:ring-green-600/25 aria-invalid:border-destructive"
            />
            <Button
              type="submit"
              variant="outline"
              className="h-12 bg-white px-5 text-base"
            >
              Receber link
            </Button>
          </div>
          {error && (
            <p
              id="tracking-email-error"
              role="alert"
              className="mt-2 text-sm font-medium text-destructive"
            >
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  );
}

export default dynamic(() => Promise.resolve(TrackingLink), {
  ssr: false,
  loading: () => <div className="mt-9 h-44 rounded-2xl bg-white" />
});
