import type { SupabaseClient } from "@supabase/supabase-js";

import { getBusinessLocality } from "@/lib/business-localities";
import { REQUEST_SERVICES } from "@/lib/service-request";
import type { RequestBusinessOption } from "@/lib/service-request-routing";
import { createClient } from "@/lib/supabase/server";

/** Negócios visíveis de cada tipo de serviço. `null` se a leitura falhar. */
export async function getRequestBusinesses(
  services = REQUEST_SERVICES,
  /** As tarefas automáticas não têm sessão: usam o acesso do servidor. */
  client?: SupabaseClient
): Promise<Record<string, RequestBusinessOption[]> | null> {
  const supabase = client ?? (await createClient());
  const { data, error } = await supabase
    .from("businesses")
    .select("id, name, slug, phone, city, user_id, category:categories!inner(slug)")
    .in("category.slug", services.flatMap(({ categories }) => categories))
    .eq("is_visible", true)
    .order("name");

  if (error) {
    console.error("Erro ao obter os negócios para os pedidos:", error);
    return null;
  }

  const adminUserId = process.env.ADMIN_USER_ID;
  const businesses = data.map(({ category, city, user_id, ...business }) => {
    const { slug } = Array.isArray(category) ? category[0] : category;
    return {
      categorySlug: slug as string,
      option: {
        ...business,
        locality: getBusinessLocality(city),
        // Sem saber quem é a Montra, não se afirma que o negócio tem dono.
        canReceive: Boolean(adminUserId && user_id && user_id !== adminUserId)
      }
    };
  });

  return Object.fromEntries(
    services.map(({ slug, categories }) => [
      slug,
      businesses
        .filter(({ categorySlug }) => categories.includes(categorySlug))
        .map(({ option }) => option)
    ])
  );
}
