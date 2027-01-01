import type { ServiceRequestDraft } from "@/lib/service-request";

export type RequestRecipient = {
  id: string;
  name: string;
  slug: string;
  /** Só conta quando o negócio carrega em "Ver contacto". */
  hasSeenContact: boolean;
  /** "will_contact" quando já tem o telefone, "interested" quando ainda não. */
  response: "will_contact" | "interested" | "declined" | null;
  message?: string;
  /** A pessoa deixou este negócio ver o telefone. */
  isChosen?: boolean;
};

/**
 * O que a pessoa pode saber. Só dá o nome de quem se mostrou disponível: os
 * outros aparecem apenas em número.
 */
export function summarizeRecipients(recipients: RequestRecipient[]) {
  return {
    sent: recipients.length,
    seen: recipients.filter(
      ({ hasSeenContact, response }) => hasSeenContact || response !== null
    ).length,
    contacting: recipients
      .filter(({ response }) => response === "will_contact")
      .map(({ name }) => name),
    interested: recipients
      .filter(({ response }) => response === "interested")
      .map(({ id, name, slug, message = "", isChosen = false }) => ({
        id,
        name,
        slug,
        message,
        isChosen
      })),
    allDeclined:
      recipients.length > 0 &&
      recipients.every(({ response }) => response === "declined")
  };
}

/** No modo "choose", o telefone só aparece depois de a pessoa escolher. */
export function canSeePhone(
  contactMode: string,
  recipient: Pick<RequestRecipient, "hasSeenContact" | "isChosen">
) {
  return contactMode === "choose"
    ? Boolean(recipient.isChosen)
    : recipient.hasSeenContact;
}

/** O estado de um pedido na lista do negócio que o recebeu. */
export function getReceivedStatus(
  contactMode: string,
  {
    hasSeenContact,
    response,
    isChosen
  }: Pick<RequestRecipient, "hasSeenContact" | "response" | "isChosen">,
  isClosed = false
) {
  if (isClosed) return { label: "Fechado pelo cliente", needsAnswer: false };
  if (response === "declined") {
    return { label: "Respondeu que não pode", needsAnswer: false };
  }
  if (contactMode === "choose") {
    if (isChosen) return { label: "Já pode ligar", needsAnswer: true };
    if (response === "interested") {
      return { label: "À espera do cliente", needsAnswer: false };
    }
  }
  if (response === "will_contact") {
    return { label: "Vai contactar", needsAnswer: false };
  }
  return hasSeenContact
    ? { label: "Falta responder", needsAnswer: true }
    : { label: "Novo", needsAnswer: true };
}

/** Sem nenhuma resposta ao fim deste tempo, mostram-se outros contactos. */
export const OVERDUE_HOURS = 24;

/** O que o link privado mostra a quem fez o pedido. */
export type TrackedRequest = {
  request: ServiceRequestDraft;
  hasEmail: boolean;
  isClosed: boolean;
  isOverdue: boolean;
  summary: ReturnType<typeof summarizeRecipients>;
  /** A quem seguiu, para não os repetir em "Outros contactos". */
  businessIds: string[];
};

/** O que o negócio vê. Sem `phone`, ainda não o pode ver. */
export type BusinessRequestView =
  | { isClosed: true }
  | {
      isClosed: false;
      /** Sem telefone nem email, para não irem parar ao browser. */
      request: ServiceRequestDraft;
      phone: string | null;
      hasSeenContact: boolean;
      response: RequestRecipient["response"];
      message: string;
      isChosen: boolean;
    };

/** Se o negócio pode dar esta resposta agora. */
export function canRespond(
  contactMode: string,
  current: Pick<RequestRecipient, "hasSeenContact" | "isChosen">,
  response: RequestRecipient["response"]
) {
  if (contactMode === "choose") {
    return !current.isChosen && response !== "will_contact";
  }
  return (
    response !== "interested" &&
    (response !== "will_contact" || current.hasSeenContact)
  );
}
