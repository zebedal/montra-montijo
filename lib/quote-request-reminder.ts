const HOUR = 60 * 60 * 1000;

/** Tempo que o negócio tem para responder antes do lembrete. */
export const QUOTE_REMINDER_AFTER_HOURS = 48;
/** Passado este tempo, lembrar já não ajuda quem pediu. */
export const QUOTE_REMINDER_MAX_HOURS = 7 * 24;

const EMAIL_TYPE_PREFIX = "quote_request_reminder:";

export function getQuoteReminderEmailType(requestId: string) {
  return `${EMAIL_TYPE_PREFIX}${requestId}`;
}

export function getQuoteReminderWindow(now: Date) {
  return {
    from: new Date(now.getTime() - QUOTE_REMINDER_MAX_HOURS * HOUR),
    to: new Date(now.getTime() - QUOTE_REMINDER_AFTER_HOURS * HOUR)
  };
}

/**
 * Junta num só email os pedidos por responder de um negócio. O envio fica
 * registado com o pedido mais recente do grupo: esse e os anteriores já foram
 * lembrados e não voltam a sê-lo, mesmo que continuem por marcar.
 *
 * `requests` são os pedidos de um negócio dentro do prazo, respondidos ou não:
 * o pedido que serviu de registo pode ter sido respondido entretanto.
 */
export function getRequestsToRemind<
  T extends { id: string; status: string; created_at: string }
>(requests: T[], sentEmailTypes: string[]) {
  const sent = new Set(sentEmailTypes);
  const sorted = [...requests].sort(
    (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)
  );
  const lastReminded = sorted.findLastIndex(({ id }) =>
    sent.has(getQuoteReminderEmailType(id))
  );

  return sorted
    .slice(lastReminded + 1)
    .filter(({ status }) => status === "new");
}
