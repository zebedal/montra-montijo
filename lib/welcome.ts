/** Dias em que a mensagem de boas-vindas ainda faz sentido para uma conta nova. */
const WELCOME_DAYS = 7;

/** Campo dos metadados da conta no Supabase, guardado quando a pessoa a fecha. */
export const WELCOME_CLOSED_KEY = "welcome_closed_at";

type WelcomeUser = {
  created_at: string;
  confirmed_at?: string;
  user_metadata?: Record<string, unknown>;
};

/**
 * Mostra as boas-vindas a partir da primeira entrada e até serem fechadas. O
 * prazo evita que apareçam a quem já tinha conta antes de existirem.
 */
export function shouldShowWelcome(user: WelcomeUser, now = new Date()) {
  if (user.user_metadata?.[WELCOME_CLOSED_KEY]) {
    return false;
  }

  const startedAt = new Date(user.confirmed_at ?? user.created_at).getTime();

  return now.getTime() - startedAt < WELCOME_DAYS * 24 * 60 * 60 * 1000;
}
