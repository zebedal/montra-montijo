import {
  parseServiceRequestDraft,
  type ServiceRequestDraft
} from "@/lib/service-request";

// O rascunho fica só neste separador do browser e desaparece ao fechá-lo.
const KEYS = {
  draft: "montra:pedido:rascunho",
  sent: "montra:pedido:enviado",
  closed: "montra:pedido:fechado"
} as const;

type Key = keyof typeof KEYS;

export function readRequest(key: Key) {
  try {
    return parseServiceRequestDraft(window.sessionStorage.getItem(KEYS[key]));
  } catch {
    return null;
  }
}

export function saveRequest(key: Key, draft: ServiceRequestDraft) {
  try {
    window.sessionStorage.setItem(KEYS[key], JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

const RECIPIENTS_KEY = "montra:pedido:negocios";

/** `null` enquanto a pessoa não mexer na lista. */
export function readRecipients(): string[] | null {
  try {
    const parsed: unknown = JSON.parse(
      window.sessionStorage.getItem(RECIPIENTS_KEY) ?? "null"
    );
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : null;
  } catch {
    return null;
  }
}

export function saveRecipients(ids: string[] | null) {
  try {
    if (ids) window.sessionStorage.setItem(RECIPIENTS_KEY, JSON.stringify(ids));
    else window.sessionStorage.removeItem(RECIPIENTS_KEY);
  } catch {
    // Sem armazenamento, volta-se à lista proposta.
  }
}

export function clearRequest(key: Key) {
  try {
    window.sessionStorage.removeItem(KEYS[key]);
  } catch {
    // Sem armazenamento não há nada para limpar.
  }
}
