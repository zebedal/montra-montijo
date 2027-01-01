import "server-only";

import { resend } from "@/lib/resend/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { MONTRA_SENDER } from "@/lib/montra-email";

type Params = {
  /** Único por negócio. Inclui o id do pedido a que o email diz respeito. */
  emailType: string;
  userId: string;
  businessId: string;
  to: string;
  message: { subject: string; html: string; text: string };
};

const UNIQUE_VIOLATION = "23505";

/** Reserva o envio antes de o email sair, para nunca sair duas vezes. */
export async function sendReservedEmailOnce({
  emailType,
  userId,
  businessId,
  to,
  message
}: Params) {
  const { data: delivery, error: reserveError } = await supabaseAdmin
    .from("transactional_email_deliveries")
    .insert({
      user_id: userId,
      business_id: businessId,
      email_type: emailType,
      recipient_email: to.trim().toLowerCase()
    })
    .select("id")
    .single();
  if (reserveError?.code === UNIQUE_VIOLATION) return;
  if (reserveError) throw reserveError;

  const { error: sendError } = await resend.emails.send({
    from: MONTRA_SENDER,
    to,
    ...message
  });

  if (sendError) {
    await supabaseAdmin
      .from("transactional_email_deliveries")
      .delete()
      .eq("id", delivery.id);
    throw new Error(`Erro ao enviar ${emailType}: ${sendError.message}`);
  }

  const { error: updateError } = await supabaseAdmin
    .from("transactional_email_deliveries")
    .update({ sent_at: new Date().toISOString() })
    .eq("id", delivery.id);
  if (updateError) throw updateError;
}
