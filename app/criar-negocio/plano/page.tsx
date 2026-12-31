import BusinessPlanContent from "@/components/business/BusinessPlanContent";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { parsePaidBusinessPlan } from "@/lib/business-plan";
import { getDraftCategoryComparison } from "@/lib/queries/getDraftCategoryComparison";
import { isServiceRequestPreviewEnabled } from "@/lib/service-request";
import { createClient } from "@/lib/supabase/server";

type Props = {
  searchParams: Promise<{
    draft?: string;
    plan?: string;
  }>;
};

export default async function BusinessPlanPage({ searchParams }: Props) {
  const { draft, plan } = await searchParams;
  const initialSelectedPlan = parsePaidBusinessPlan(plan);
  const [admin, categoryComparison] = await Promise.all([
    requireAdmin(),
    draft
      ? createClient().then((supabase) =>
          getDraftCategoryComparison(supabase, draft)
        )
      : null
  ]);

  return (
    <BusinessPlanContent
      initialDraftId={draft ?? null}
      initialSelectedPlan={initialSelectedPlan}
      canPublishTestBusiness={admin.authorized}
      categoryComparison={categoryComparison}
      hasServiceRequests={isServiceRequestPreviewEnabled()}
    />
  );
}
