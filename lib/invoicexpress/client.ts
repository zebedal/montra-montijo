import "server-only";

import type {
  InvoiceXpressApi,
  InvoiceXpressDocument
} from "@/lib/invoicexpress/issueInvoiceReceipt";
import { TERRA } from "@/lib/terra";

const TIMEOUT_MS = 15_000;

/**
 * O interruptor é separado da chave, para testar a conta sem emitir faturas. O
 * webhook do Stripe já recebe `invoice.paid`.
 */
export function isInvoicingEnabled() {
  return process.env.INVOICEXPRESS_ENABLED === "true";
}

/** Devolve null enquanto a conta não estiver configurada: nada é emitido. */
export function getInvoiceXpressApi(): InvoiceXpressApi | null {
  const account = process.env.INVOICEXPRESS_ACCOUNT;
  const apiKey = process.env.INVOICEXPRESS_API_KEY;
  if (!account || !apiKey) return null;

  async function call(method: "GET" | "POST" | "PUT", path: string, body?: unknown) {
    // A chave vai no endereço: os erros só podem mostrar `path`.
    const url = new URL(`https://${account}.app.invoicexpress.com/${path}`);
    url.searchParams.set("api_key", apiKey!);

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: {
          accept: "application/json",
          "content-type": "application/json"
        },
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS)
      });
    } catch {
      throw new Error(`O InvoiceXpress não respondeu a ${method} ${path}.`);
    }

    const text = await response.text();
    if (!response.ok) {
      throw new Error(
        `O InvoiceXpress devolveu ${response.status} a ${method} ${path}: ${text.slice(0, 300)}`
      );
    }
    return text;
  }

  function parseDocument(text: string): InvoiceXpressDocument {
    const data = JSON.parse(text) as Record<string, InvoiceXpressDocument>;
    const document = data.invoice ?? data.invoice_receipt;
    if (!document?.id) throw new Error("Resposta inesperada do InvoiceXpress.");
    return document;
  }

  return {
    async create(request) {
      return parseDocument(await call("POST", "invoice_receipts.json", request));
    },
    async get(documentId) {
      return parseDocument(
        await call("GET", `invoice_receipts/${documentId}.json`)
      );
    },
    async finalize(documentId) {
      await call("PUT", `invoice_receipts/${documentId}/change-state.json`, {
        invoice: { state: "finalized" }
      });
    },
    async deleteDraft(documentId) {
      await call("PUT", `invoice_receipts/${documentId}/change-state.json`, {
        invoice: { state: "deleted" }
      });
    },
    async sendEmail(documentId, email) {
      await call("PUT", `invoice_receipts/${documentId}/email-document.json`, {
        message: {
          client: { email, save: "0" },
          subject: `Fatura-recibo da ${TERRA.siteName}`,
          body: `Olá,\n\nEnviamos em anexo a fatura-recibo do seu plano na ${TERRA.siteName}.\n\nObrigado por fazer parte da Montra.`
        }
      });
    }
  };
}
