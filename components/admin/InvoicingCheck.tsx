"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";

type Result = { ok?: boolean; total?: number; taxes?: number; error?: string };

function getMessage({ ok, total, taxes, error }: Result) {
  if (error) return error;
  if (ok) return "Tudo certo: o rascunho saiu com 4,99 € e sem IVA.";
  return `A ligação funciona, mas o rascunho saiu com ${total} € no total e ${taxes} € de IVA. Falta criar o imposto IVA0 (0%) no InvoiceXpress.`;
}

export default function InvoicingCheck() {
  const [message, setMessage] = useState("");
  const [isTesting, setIsTesting] = useState(false);

  async function runCheck() {
    setIsTesting(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/invoicing-check", {
        method: "POST"
      });
      setMessage(getMessage((await response.json()) as Result));
    } catch {
      setMessage("Não foi possível fazer o teste. Tente outra vez.");
    } finally {
      setIsTesting(false);
    }
  }

  return (
    <div className="mt-6">
      <Button onClick={runCheck} disabled={isTesting}>
        {isTesting ? "A testar..." : "Testar ligação"}
      </Button>
      <p role="status" className="mt-4 text-sm">
        {message}
      </p>
    </div>
  );
}
