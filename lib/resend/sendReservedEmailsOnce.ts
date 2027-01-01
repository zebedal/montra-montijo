import "server-only";

import { createHash } from "node:crypto";

import { MONTRA_SENDER } from "@/lib/montra-email";
import { resend } from "@/lib/resend/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type ReservedEmail = {
  /** Único por negócio. Inclui o id do pedido a que o email diz respeito. */
  emailType: string;
  userId: string;
  businessId: string;
  to: string;
  /** Sem `text`: o Resend cria a versão simples a partir do HTML. */
  message: { subject: string; html: string };
};

/** O Resend aceita até 100 emails em cada chamada. */
const BATCH_SIZE = 100;

const keyOf = (businessId: string, emailType: string) =>
  `${businessId}:${emailType}`;

async function sendBatch(emails: ReservedEmail[]) {
  const { data: reserved, error: reserveError } = await supabaseAdmin
    .from("transactional_email_deliveries")
    .upsert(
      emails.map((email) => ({
        user_id: email.userId,
        business_id: email.businessId,
        email_type: email.emailType,
        recipient_email: email.to.trim().toLowerCase()
      })),
      { onConflict: "business_id,email_type", ignoreDuplicates: true }
    )
    .select("id, business_id, email_type");
  if (reserveError) {
    throw new Error(`Reservar emails (${reserveError.code})`);
  }

  // Só voltam as linhas novas: o que já tinha saído fica de fora.
  const ids = new Map(
    reserved.map((row) => [keyOf(row.business_id, row.email_type), row.id])
  );
  const pending = emails.flatMap((email) => {
    const id = ids.get(keyOf(email.businessId, email.emailType));
    return id ? [{ id, email }] : [];
  });
  if (pending.length === 0) return 0;

  const { data, error } = await resend.batch.send(
    pending.map(({ email }) => ({
      from: MONTRA_SENDER,
      to: email.to,
      ...email.message
    })),
    {
      // Um endereço errado não impede os outros de receber.
      batchValidation: "permissive",
      idempotencyKey: createHash("sha256")
        .update(pending.map(({ id }) => id).join())
        .digest("hex")
    }
  );

  const failed = new Set(
    error
      ? pending.map(({ id }) => id)
      : (data.errors ?? []).map(({ index }) => pending[index].id)
  );
  const sent = pending.map(({ id }) => id).filter((id) => !failed.has(id));

  // O que falhou deixa de estar reservado, para se poder tentar outra vez.
  if (failed.size > 0) {
    await supabaseAdmin
      .from("transactional_email_deliveries")
      .delete()
      .in("id", [...failed]);
  }
  if (sent.length > 0) {
    const { error: updateError } = await supabaseAdmin
      .from("transactional_email_deliveries")
      .update({ sent_at: new Date().toISOString() })
      .in("id", sent);
    if (updateError) throw new Error(`Registar emails (${updateError.code})`);
  }
  if (failed.size > 0) {
    throw new Error(
      `Falharam ${failed.size} de ${pending.length} emails (${error?.name ?? "endereço recusado"})`
    );
  }
  return sent.length;
}

/** Como `sendReservedEmailOnce`, para vários emails de uma vez. */
export async function sendReservedEmailsOnce(emails: ReservedEmail[]) {
  let sent = 0;
  for (let start = 0; start < emails.length; start += BATCH_SIZE) {
    sent += await sendBatch(emails.slice(start, start + BATCH_SIZE));
  }
  return sent;
}
