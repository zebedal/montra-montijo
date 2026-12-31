/**
 * Cópia do formulário de criação guardada no navegador enquanto a pessoa cria
 * conta. Usa o localStorage porque o link do email de confirmação abre outro
 * separador, onde o sessionStorage do primeiro não existe.
 */
export const PENDING_BUSINESS_FORM_KEY = "montra-pending-business-form";

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export type PendingBusinessForm<Form> = {
  form: Form;
  /** Passo onde a pessoa estava, para retomar no mesmo sítio. */
  step: number;
  hadMedia: boolean;
};

export function serializePendingForm<Form>(
  pending: PendingBusinessForm<Form>,
  now = Date.now()
) {
  return JSON.stringify({ ...pending, savedAt: now });
}

/** Devolve null se não houver nada guardado, for inválido ou já for antigo. */
export function parsePendingForm<Form>(
  value: string | null,
  now = Date.now()
): PendingBusinessForm<Form> | null {
  if (!value) return null;

  try {
    const parsed = JSON.parse(value) as Partial<
      PendingBusinessForm<Form> & { savedAt: number }
    > | null;

    if (
      !parsed?.form ||
      typeof parsed.form !== "object" ||
      typeof parsed.savedAt !== "number" ||
      now - parsed.savedAt > MAX_AGE_MS
    ) {
      return null;
    }

    return {
      form: parsed.form,
      step: typeof parsed.step === "number" ? parsed.step : 0,
      hadMedia: parsed.hadMedia === true
    };
  } catch {
    return null;
  }
}
