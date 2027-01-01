/** Quando sai cada email dos pedidos de serviço. Sem base de dados. */

/** O que acabou de acontecer a um pedido e pode dar origem a emails. */
export type RequestEmailEvent = {
  requestId: string;
} & (
  | { type: "created" | "email_added" }
  | { type: "replied" | "chosen"; recipientId: string }
);

/**
 * Os emails só saem do site público e com `SERVICE_REQUEST_EMAILS_ENABLED`.
 * Em develop, mesmo com a variável ligada, nunca sai nenhum: a base de dados e
 * a conta do Resend são as de produção.
 */
export function areRequestEmailsEnabled(
  env: {
    VERCEL_ENV?: string;
    SERVICE_REQUEST_EMAILS_ENABLED?: string;
  } = process.env as Record<string, string | undefined>
) {
  return (
    env.VERCEL_ENV === "production" &&
    env.SERVICE_REQUEST_EMAILS_ENABLED === "true"
  );
}

/**
 * O plano grátis do Resend envia 100 emails por dia, a contar com os de
 * registo e de pagamento. Os pedidos nunca os podem gastar todos. Os avisos
 * aos negócios param primeiro e seguem depois, pela tarefa automática.
 */
export const MAX_NEW_REQUEST_EMAILS_PER_DAY = 60;
export const MAX_REQUEST_EMAILS_PER_DAY = 80;

/** Ninguém pode usar o formulário para encher a caixa de outra pessoa. */
export const MAX_EMAILS_PER_REQUESTER_PER_DAY = 10;

const HOUR = 3_600_000;

/** O pedido mais antigo que ainda pode receber um email automático. */
export const LAST_EMAIL_HOURS = 84;

/**
 * O que a tarefa automática faz a um pedido aberto. Corre duas vezes por dia,
 * por isso cada janela tem de durar pelo menos 15 horas.
 */
export function getDueRequestEmail(
  createdAt: string,
  hasAnswer: boolean,
  now = Date.now()
): "created" | "follow_up" | "resolved" | null {
  const hours = (now - Date.parse(createdAt)) / HOUR;
  // Nos primeiros minutos, o envio normal ainda pode estar a decorrer.
  if (hours < 0.25 || hours >= LAST_EMAIL_HOURS) return null;
  if (hours < 24) return "created";
  if (hours < 48) return hasAnswer ? null : "follow_up";
  return "resolved";
}
