import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import { DB_SCHEMA } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/**
 * Cliente com a sessão de quem faz o pedido, nas rotas que a app também usa.
 *
 * O site envia a sessão nos cookies. A app não tem cookies e envia o código da
 * sessão no cabeçalho `Authorization`. Nos dois casos, `auth.getUser()`
 * confirma a sessão no Supabase e as regras RLS aplicam-se a essa pessoa.
 */
export async function createRequestClient(request: Request) {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer\s+(\S+)$/i)?.[1];

  if (!token) return createClient();

  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      db: { schema: DB_SCHEMA },
      auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false
      },
      global: { headers: { Authorization: `Bearer ${token}` } }
    }
  );
}
