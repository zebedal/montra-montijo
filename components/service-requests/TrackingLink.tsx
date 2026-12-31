"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Copy } from "lucide-react";
import { toast } from "sonner";

import { readRequest } from "@/components/service-requests/draft-storage";
import { Button } from "@/components/ui/button";

/** Sem email, este ecrã é a única oportunidade de guardar o link. */
function TrackingLink() {
  const request = readRequest("sent");
  const hasEmail = Boolean(request?.email.trim());
  const trackingPath = `/pedir-orcamento/acompanhar?servico=${request?.service ?? ""}`;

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
    <section className="mt-9 rounded-2xl bg-brand-mint p-6">
      <h2 className="text-lg font-bold">Veja quem viu o seu pedido</h2>
      <p className="mt-1 leading-7">
        {hasEmail
          ? "Também lhe enviamos este link por email."
          : "Guarde o link. Como não deixou email, é aí que vê se alguém respondeu."}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button
          asChild
          variant="primary"
          className="h-12 px-6 text-base font-semibold"
        >
          <Link href={trackingPath}>
            Acompanhar o pedido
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
    </section>
  );
}

export default dynamic(() => Promise.resolve(TrackingLink), {
  ssr: false,
  loading: () => <div className="mt-9 h-44 rounded-2xl bg-brand-mint" />
});
