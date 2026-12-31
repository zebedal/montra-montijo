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

export function clearRequest(key: Key) {
  try {
    window.sessionStorage.removeItem(KEYS[key]);
  } catch {
    // Sem armazenamento não há nada para limpar.
  }
}
