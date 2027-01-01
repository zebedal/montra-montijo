import {
  parseServiceRequestDraft,
  type ServiceRequestDraft
} from "@/lib/service-request";

// O rascunho fica só neste separador do browser e desaparece ao fechá-lo.
const KEYS = {
  draft: "montra:pedido:rascunho",
  sent: "montra:pedido:enviado"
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

function readJson(key: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(
      window.sessionStorage.getItem(key) ?? "{}"
    );
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function saveJson(key: string, value: object | null) {
  try {
    if (value) window.sessionStorage.setItem(key, JSON.stringify(value));
    else window.sessionStorage.removeItem(key);
  } catch {
    // Sem armazenamento, volta-se ao estado inicial ao recarregar.
  }
}

const RECIPIENTS_KEY = "montra:pedido:negocios";

export type RecipientChoice = {
  /** Negócios que a pessoa tirou da lista. */
  excluded: string[];
  /** Só na versão de teste: incluir negócios que ainda não têm dono. */
  includesUnowned: boolean;
};

export function readRecipientChoice(): RecipientChoice {
  const { excluded, includesUnowned } = readJson(RECIPIENTS_KEY);
  return {
    excluded: Array.isArray(excluded)
      ? excluded.filter((id): id is string => typeof id === "string")
      : [],
    includesUnowned: includesUnowned === true
  };
}

export function saveRecipientChoice(choice: RecipientChoice | null) {
  saveJson(RECIPIENTS_KEY, choice);
}

const ACCESS_KEY = "montra:pedido:codigos";

export type RequestAccess = {
  token: string;
  /** Só na versão de teste: abre o pedido como um dos negócios. */
  testBusinessToken?: string;
};

/** Os códigos do último pedido feito neste separador. */
export function readRequestAccess(): RequestAccess | null {
  const { token, testBusinessToken } = readJson(ACCESS_KEY);
  return typeof token === "string"
    ? {
        token,
        testBusinessToken:
          typeof testBusinessToken === "string" ? testBusinessToken : undefined
      }
    : null;
}

export function saveRequestAccess(access: RequestAccess) {
  saveJson(ACCESS_KEY, access);
}

export function clearRequest(key: Key) {
  try {
    window.sessionStorage.removeItem(KEYS[key]);
  } catch {
    // Sem armazenamento não há nada para limpar.
  }
}
