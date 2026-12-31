import {
  parseServiceRequestDraft,
  type ServiceRequestDraft
} from "@/lib/service-request";
import type { RequestRecipient } from "@/lib/service-request-tracking";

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
  /** Só na versão de teste: continuar com negócios inventados. */
  usesExamples: boolean;
};

export function readRecipientChoice(): RecipientChoice {
  const { excluded, usesExamples } = readJson(RECIPIENTS_KEY);
  return {
    excluded: Array.isArray(excluded)
      ? excluded.filter((id): id is string => typeof id === "string")
      : [],
    usesExamples: usesExamples === true
  };
}

export function saveRecipientChoice(choice: RecipientChoice | null) {
  saveJson(RECIPIENTS_KEY, choice);
}

const TEST_BUSINESS_KEY = "montra:pedido:negocio-de-teste";

/** Liga os dois lados na versão de teste: o que faz como negócio vê-se no pedido. */
export function readTestBusiness(id = ""): RequestRecipient {
  const saved = readJson(TEST_BUSINESS_KEY + id);
  const response = saved.response;
  return {
    name: "O seu negócio de teste",
    hasSeenContact: saved.hasSeenContact === true,
    response:
      response === "will_contact" ||
      response === "interested" ||
      response === "declined"
        ? response
        : null,
    message: typeof saved.message === "string" ? saved.message : "",
    isChosen: saved.isChosen === true
  };
}

export function saveTestBusiness(recipient: RequestRecipient | null, id = "") {
  saveJson(TEST_BUSINESS_KEY + id, recipient);
}

export function clearRequest(key: Key) {
  try {
    window.sessionStorage.removeItem(KEYS[key]);
  } catch {
    // Sem armazenamento não há nada para limpar.
  }
}
