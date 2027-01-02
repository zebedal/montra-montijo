import { sendWelcomeEmail } from "@/lib/resend/sendWelcomeEmail";
import { supabaseAdmin } from "@/lib/supabase/admin";

type SendWelcomeEmailOnceParams = {
  userId: string;
  email: string;
};

type SendWelcomeEmailOnceResult = {
  sent: boolean;
  alreadySent: boolean;
};

export async function sendWelcomeEmailOnce({
  userId,
  email
}: SendWelcomeEmailOnceParams): Promise<SendWelcomeEmailOnceResult> {
  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (profileError) {
    console.error(
      "Erro ao verificar o estado do email de boas-vindas:",
      profileError
    );

    throw new Error(
      "Não foi possível verificar o estado do email de boas-vindas."
    );
  }

  if (!profile) {
    console.error("Perfil não encontrado para o utilizador:", userId);

    throw new Error("Perfil do utilizador não encontrado.");
  }

  /*
   * Marcar antes de enviar, para dois pedidos ao mesmo tempo não enviarem dois
   * emails. Se o envio falhar, a marca é retirada.
   */
  const { data: reserved, error: reserveError } = await supabaseAdmin
    .from("profiles")
    .update({
      welcome_email_sent_at: new Date().toISOString()
    })
    .eq("id", userId)
    .is("welcome_email_sent_at", null)
    .select("id");

  if (reserveError) {
    console.error("Erro ao reservar o email de boas-vindas:", reserveError);

    throw new Error("Não foi possível reservar o email de boas-vindas.");
  }

  if (reserved.length === 0) {
    return {
      sent: false,
      alreadySent: true
    };
  }

  try {
    await sendWelcomeEmail({
      email
    });
  } catch (sendError) {
    const { error: releaseError } = await supabaseAdmin
      .from("profiles")
      .update({
        welcome_email_sent_at: null
      })
      .eq("id", userId);

    if (releaseError) {
      console.error(
        "O email de boas-vindas não saiu e ficou marcado como enviado:",
        releaseError
      );
    }

    throw sendError;
  }

  return {
    sent: true,
    alreadySent: false
  };
}
