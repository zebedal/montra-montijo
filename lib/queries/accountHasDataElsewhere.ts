import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";
import { DB_SCHEMA, DEFAULT_SCHEMA } from "@/lib/supabase/config";

/** Resposta do Supabase quando a função não está na base de dados. */
const FUNCTION_NOT_FOUND = "PGRST202";

/**
 * Diz se a pessoa tem dados noutro site que use o mesmo projeto Supabase, caso
 * em que o login não pode ser apagado. A função só existe nas bases de dados
 * partilhadas. Na dúvida, dá erro, para nunca apagar dados de outro site.
 */
export async function accountHasDataElsewhere(userId: string) {
  const { data, error } = await supabaseAdmin.rpc(
    "account_has_data_elsewhere",
    { p_user_id: userId }
  );

  // Num schema próprio, a falta da função é um erro de instalação.
  if (error?.code === FUNCTION_NOT_FOUND && DB_SCHEMA === DEFAULT_SCHEMA) {
    return false;
  }
  if (error) throw error;
  if (typeof data !== "boolean") {
    throw new Error("Resposta inesperada ao procurar dados noutros sites.");
  }

  return data;
}
