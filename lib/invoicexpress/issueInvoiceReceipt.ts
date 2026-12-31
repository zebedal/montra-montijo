import type { InvoiceReceiptRequest } from "@/lib/invoicexpress/invoice-receipt";

export type InvoiceXpressDocument = {
  id: number;
  status: string;
  total: number;
  taxes: number;
};

export type InvoiceXpressApi = {
  create(request: InvoiceReceiptRequest): Promise<InvoiceXpressDocument>;
  get(documentId: number): Promise<InvoiceXpressDocument>;
  finalize(documentId: number): Promise<void>;
  deleteDraft(documentId: number): Promise<void>;
  sendEmail(documentId: number, email: string): Promise<void>;
};

/** Progresso guardado na base de dados, para retomar sem repetir documentos. */
export type InvoiceProgress = {
  documentId: number | null;
  issued: boolean;
  emailed: boolean;
};

function matchesPayment(
  document: InvoiceXpressDocument,
  request: InvoiceReceiptRequest
) {
  return (
    Number(document.total) === Number(request.invoice.items[0].unit_price) &&
    Number(document.taxes) === 0
  );
}

/**
 * Testa a conta com um rascunho, que é logo apagado. Nunca o torna definitivo:
 * uma fatura fictícia emitida ficaria na contabilidade real.
 */
export async function checkInvoicing(
  api: InvoiceXpressApi,
  request: InvoiceReceiptRequest
) {
  const document = await api.create(request);
  await api.deleteDraft(document.id);

  return {
    ok: matchesPayment(document, request),
    total: Number(document.total),
    taxes: Number(document.taxes)
  };
}

/**
 * Cria um rascunho, confirma o total e só depois o torna definitivo. Cada passo
 * fica guardado: se um falhar, a tentativa seguinte continua a partir dele.
 */
export async function issueInvoiceReceipt({
  api,
  request,
  progress,
  saveProgress
}: {
  api: InvoiceXpressApi;
  request: InvoiceReceiptRequest;
  progress: InvoiceProgress;
  saveProgress: (progress: Partial<InvoiceProgress>) => Promise<void>;
}) {
  let { documentId } = progress;

  if (!progress.issued) {
    let document: InvoiceXpressDocument;

    if (documentId) {
      document = await api.get(documentId);
    } else {
      document = await api.create(request);
      documentId = document.id;
      await saveProgress({ documentId });
    }

    // Uma resposta perdida pode esconder um documento que já é definitivo.
    if (document.status === "draft") {
      if (!matchesPayment(document, request)) {
        throw new Error(
          "O rascunho não corresponde ao valor pago sem IVA. Não foi emitido."
        );
      }
      await api.finalize(documentId);
    } else if (document.status !== "final" && document.status !== "settled") {
      throw new Error(`O documento está no estado "${document.status}".`);
    }

    await saveProgress({ issued: true });
  }

  const { email } = request.invoice.client;
  if (!progress.emailed && documentId && email) {
    await api.sendEmail(documentId, email);
    await saveProgress({ emailed: true });
  }
}
