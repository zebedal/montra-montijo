import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

type Params = {
  /** Único por negócio. */
  emailType: string;
  userId: string;
  businessId: string;
  email: string;
  /** Envia o email. Tem de lançar um erro se ele não sair. */
  send: () => Promise<unknown>;
};

const UNIQUE_VIOLATION = "23505";

/**
 * Reserva o envio antes de o email sair, para nunca sair duas vezes, mesmo com
 * dois pedidos ao mesmo tempo. Se o envio falhar, a reserva é desfeita e pode
 * voltar a ser tentado.
 */
export async function sendOncePerBusiness({
  emailType,
  userId,
  businessId,
  email,
  send
}: Params) {
  const { data: delivery, error: reserveError } = await supabaseAdmin
    .from("transactional_email_deliveries")
    .insert({
      user_id: userId,
      business_id: businessId,
      email_type: emailType,
      recipient_email: email.trim().toLowerCase()
    })
    .select("id")
    .single();
  if (reserveError?.code === UNIQUE_VIOLATION) {
    return { sent: false, alreadySent: true };
  }
  if (reserveError) {
    console.error("Erro ao reservar o envio:", { emailType, reserveError });
    throw new Error("Não foi possível reservar o envio do email.");
  }

  try {
    await send();
  } catch (sendError) {
    const { error: releaseError } = await supabaseAdmin
      .from("transactional_email_deliveries")
      .delete()
      .eq("id", delivery.id);
    if (releaseError) {
      console.error("O email não saiu e a reserva ficou por desfazer:", {
        emailType,
        businessId,
        releaseError
      });
    }
    throw sendError;
  }

  const { error: updateError } = await supabaseAdmin
    .from("transactional_email_deliveries")
    .update({ sent_at: new Date().toISOString() })
    .eq("id", delivery.id);
  if (updateError) {
    // O email saiu e a reserva impede a repetição: falta só a hora do envio.
    console.error("Email enviado, mas sem a hora registada:", {
      emailType,
      businessId,
      updateError
    });
  }

  return { sent: true, alreadySent: false };
}
