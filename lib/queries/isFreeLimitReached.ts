import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  FREE_BUSINESSES_FILTER,
  hasReachedFreeLimit
} from "@/lib/free-business-limit";

/** A conta da Montra não tem limite: é ela que cria as fichas sem dono. */
export async function isFreeLimitReached(
  supabase: SupabaseClient,
  userId: string
) {
  const isAdmin = userId === process.env.ADMIN_USER_ID;

  if (isAdmin) return false;

  const { count, error } = await supabase
    .from("businesses")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .or(FREE_BUSINESSES_FILTER);

  if (error) throw error;

  return hasReachedFreeLimit({ freeBusinesses: count ?? 0, isAdmin });
}

/**
 * Para avisar nas páginas. Uma falha aqui só esconde o aviso: o limite volta a
 * ser verificado ao publicar.
 */
export async function shouldWarnAboutFreeLimit(supabase: SupabaseClient) {
  try {
    const {
      data: { user }
    } = await supabase.auth.getUser();

    return user ? await isFreeLimitReached(supabaseAdmin, user.id) : false;
  } catch (error) {
    console.error("Erro ao verificar o limite de negócios gratuitos:", error);
    return false;
  }
}
