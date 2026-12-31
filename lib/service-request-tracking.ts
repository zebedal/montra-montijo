export type RequestRecipient = {
  name: string;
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
    interested: recipients.filter(({ response }) => response === "interested"),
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
