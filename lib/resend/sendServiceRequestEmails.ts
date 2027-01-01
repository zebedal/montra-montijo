import "server-only";

import { after } from "next/server";

import { hoursAgo } from "@/lib/abuse-limits";
import {
  buildServiceRequestChosenEmail,
  buildServiceRequestConfirmationEmail,
  buildServiceRequestEmail,
  buildServiceRequestFollowUpEmail,
  buildServiceRequestReplyEmail,
  buildServiceRequestResolvedEmail
} from "@/lib/emails/service-request";
import { getRequestBusinesses } from "@/lib/queries/request-businesses";
import {
  getOpenRequestIds,
  getRequestForEmails,
  getRequestSecret,
  type RequestForEmails
} from "@/lib/queries/service-requests";
import {
  sendReservedEmailsOnce,
  type ReservedEmail
} from "@/lib/resend/sendReservedEmailsOnce";
import { getRequestService } from "@/lib/service-request";
import { createEmailToken } from "@/lib/service-request-access";
import {
  areRequestEmailsEnabled,
  getDueRequestEmail,
  LAST_EMAIL_HOURS,
  MAX_EMAILS_PER_REQUESTER_PER_DAY,
  MAX_NEW_REQUEST_EMAILS_PER_DAY,
  MAX_REQUEST_EMAILS_PER_DAY,
  type RequestEmailEvent
} from "@/lib/service-request-notifications";
import { getOtherContacts } from "@/lib/service-request-routing";
import { getSiteUrl } from "@/lib/site-url";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** O código vai depois do `#`, para não ficar em nenhum registo. */
function getLink(kind: "request" | "recipient", id: string) {
  const page = kind === "request" ? "acompanhar" : "negocio";
  return `${getSiteUrl()}/fazer-pedido/${page}#${createEmailToken(kind, id, getRequestSecret())}`;
}

async function countEmailsToday(to?: string) {
  let query = supabaseAdmin
    .from("transactional_email_deliveries")
    .select("id", { count: "exact", head: true })
    .like("email_type", "service_request_%")
    .gte("created_at", hoursAgo(24));
  if (to) query = query.eq("recipient_email", to);
  const { count, error } = await query;
  if (error) throw new Error(`Contar emails (${error.code})`);
  return count ?? 0;
}

/** Os negócios da Montra, ainda sem dono, nunca recebem emails. */
function getOwnerId(recipient: RequestForEmails["recipients"][number]) {
  const { userId } = recipient.business;
  return userId && userId !== process.env.ADMIN_USER_ID ? userId : null;
}

async function toBusiness(
  recipients: RequestForEmails["recipients"],
  emailType: string,
  buildMessage: (
    recipient: RequestForEmails["recipients"][number]
  ) => ReservedEmail["message"]
) {
  const emails: ReservedEmail[] = [];
  for (const recipient of recipients) {
    const userId = getOwnerId(recipient);
    if (!userId) continue;
    const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
    if (error || !data.user?.email) {
      console.error("Pedido de serviço: dono sem email", recipient.business.id);
      continue;
    }
    emails.push({
      emailType,
      userId,
      businessId: recipient.business.id,
      to: data.user.email,
      message: buildMessage(recipient)
    });
  }
  return emails;
}

/**
 * Quem pede não tem conta. O registo fica sempre no mesmo negócio do pedido,
 * para cada email sair uma só vez.
 */
async function toRequester(
  { id, email, recipients }: RequestForEmails,
  name: string,
  message: ReservedEmail["message"]
): Promise<ReservedEmail[]> {
  const anchor = recipients.find((recipient) => recipient.business.userId);
  if (!email || !anchor?.business.userId) return [];
  if ((await countEmailsToday(email)) >= MAX_EMAILS_PER_REQUESTER_PER_DAY) {
    return [];
  }
  return [
    {
      emailType: `service_request_${name}:${id}`,
      userId: anchor.business.userId,
      businessId: anchor.business.id,
      to: email,
      message
    }
  ];
}

async function getEmails(
  type: RequestEmailEvent["type"] | "follow_up" | "resolved",
  data: RequestForEmails,
  recipientId?: string
): Promise<ReservedEmail[]> {
  const { id, request, recipients } = data;
  const trackingUrl = getLink("request", id);
  const recipient = recipients.find((item) => item.id === recipientId);

  switch (type) {
    case "created":
    case "email_added": {
      const confirmation = await toRequester(
        data,
        "confirmation",
        buildServiceRequestConfirmationEmail(request, trackingUrl)
      );
      if (type === "email_added") return confirmation;
      return [
        ...confirmation,
        ...(await toBusiness(recipients, `service_request_new:${id}`, (item) =>
          buildServiceRequestEmail(
            request,
            item.business.name,
            getLink("recipient", item.id)
          )
        ))
      ];
    }
    case "replied":
      // O negócio pode ter voltado atrás entretanto.
      if (!recipient?.response || recipient.response === "declined") return [];
      return toRequester(
        data,
        "reply",
        buildServiceRequestReplyEmail(
          request,
          recipient.business.name,
          recipient.message,
          trackingUrl
        )
      );
    case "chosen":
      return toBusiness(
        recipient ? [recipient] : [],
        `service_request_chosen:${id}`,
        (item) =>
          buildServiceRequestChosenEmail(
            request,
            item.business.name,
            getLink("recipient", item.id)
          )
      );
    case "follow_up": {
      const service = getRequestService(request.service);
      const businesses = service
        ? (await getRequestBusinesses([service], supabaseAdmin))?.[service.slug]
        : [];
      // Sem conseguir ler os contactos, tenta outra vez na próxima hora marcada.
      if (!businesses) throw new Error("Contactos indisponíveis");
      const contacts = getOtherContacts(
        businesses,
        recipients.map(({ business }) => business.id)
      );
      return toRequester(
        data,
        "follow_up",
        buildServiceRequestFollowUpEmail(
          request,
          contacts.map(({ name, phone }) => ({ name, phone: phone ?? "" })),
          trackingUrl
        )
      );
    }
    case "resolved":
      return toRequester(
        data,
        "resolved",
        buildServiceRequestResolvedEmail(request, trackingUrl)
      );
  }
}

async function send(
  type: Parameters<typeof getEmails>[0],
  data: RequestForEmails,
  recipientId?: string
) {
  if (data.isClosed) return 0;
  const emails = await getEmails(type, data, recipientId);
  if (emails.length === 0) return 0;
  const limit =
    type === "created"
      ? MAX_NEW_REQUEST_EMAILS_PER_DAY
      : MAX_REQUEST_EMAILS_PER_DAY;
  if ((await countEmailsToday()) + emails.length > limit) {
    console.error("Pedidos de serviço: limite diário de emails atingido.");
    return 0;
  }
  return sendReservedEmailsOnce(emails);
}

/** Envia o que este acontecimento pede. Repetir não envia outra vez. */
export async function sendServiceRequestEmails(event: RequestEmailEvent) {
  if (!areRequestEmailsEnabled()) return 0;
  const data = await getRequestForEmails(event.requestId);
  if (!data) return 0;
  return send(
    event.type,
    data,
    "recipientId" in event ? event.recipientId : undefined
  );
}

/** Não atrasa a resposta, e uma falha no email não estraga o pedido. */
export function notifyAfterResponse(event: RequestEmailEvent | null) {
  if (!event || !areRequestEmailsEnabled()) return;
  after(async () => {
    try {
      await sendServiceRequestEmails(event);
    } catch (error) {
      console.error(
        "Erro nos emails dos pedidos:",
        error instanceof Error ? error.message : "desconhecido"
      );
    }
  });
}

/** O que falta enviar dos pedidos abertos. Corre duas vezes por dia. */
export async function sendDueServiceRequestEmails() {
  if (!areRequestEmailsEnabled()) return { sent: 0, failed: 0 };
  let sent = 0;
  let failed = 0;
  for (const id of await getOpenRequestIds(hoursAgo(LAST_EMAIL_HOURS))) {
    try {
      const data = await getRequestForEmails(id);
      if (!data) continue;
      const answered = data.recipients.filter(
        ({ response }) => response && response !== "declined"
      );
      const type = getDueRequestEmail(data.createdAt, answered.length > 0);
      if (type) sent += await send(type, data);
      // Repete só os avisos que falharam na altura: os outros já têm registo.
      if (answered[0]) sent += await send("replied", data, answered[0].id);
      for (const recipient of answered.filter(({ isChosen }) => isChosen)) {
        sent += await send("chosen", data, recipient.id);
      }
    } catch (error) {
      failed += 1;
      console.error(
        "Erro nos emails dos pedidos:",
        error instanceof Error ? error.message : "desconhecido"
      );
    }
  }
  return { sent, failed };
}
