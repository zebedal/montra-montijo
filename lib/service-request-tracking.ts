export type RequestRecipient = {
  name: string;
  /** Só conta quando o negócio carrega em "Ver contacto". */
  hasSeenContact: boolean;
  response: "will_contact" | "declined" | null;
};

/**
 * O que a pessoa pode saber. Só dá o nome de quem disse que vai contactar:
 * os outros aparecem apenas em número.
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
    allDeclined:
      recipients.length > 0 &&
      recipients.every(({ response }) => response === "declined")
  };
}
