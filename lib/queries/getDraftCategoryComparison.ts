import type { SupabaseClient } from "@supabase/supabase-js";

import { getCategoryComparison } from "@/lib/business-plan";

/** Uma falha aqui só esconde a comparação: não impede a escolha do plano. */
export async function getDraftCategoryComparison(
  supabase: SupabaseClient,
  draftId: string
) {
  const { data: draft } = await supabase
    .from("business_drafts")
    .select("data")
    .eq("id", draftId)
    .maybeSingle();
  const categoryId = draft?.data?.form?.category_id;

  if (typeof categoryId !== "string" || !categoryId) return null;

  const [category, businesses] = await Promise.all([
    supabase.from("categories").select("name").eq("id", categoryId).maybeSingle(),
    supabase
      .from("businesses")
      .select("id", { count: "exact", head: true })
      .eq("category_id", categoryId)
      .eq("is_visible", true)
  ]);

  return getCategoryComparison(category.data?.name, businesses.count ?? 0);
}
