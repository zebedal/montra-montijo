import "server-only";

import { getReportSubscriptionMetadata } from "@/lib/report-subscription";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** Chamar só depois de validar quem faz o pedido (sessão ou link assinado). */
export async function updateReportSubscription(
  userId: string,
  enabled: boolean
) {
  const {
    data: { user },
    error: userError
  } = await supabaseAdmin.auth.admin.getUserById(userId);

  if (userError || !user) {
    return { error: userError ?? new Error("Utilizador não encontrado.") };
  }

  const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
    app_metadata: {
      ...user.app_metadata,
      ...getReportSubscriptionMetadata(enabled, new Date())
    }
  });

  return { error };
}
