import BusinessPlanContent from "@/components/business/BusinessPlanContent";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { parsePaidBusinessPlan } from "@/lib/business-plan";
import { getDraftCategoryComparison } from "@/lib/queries/getDraftCategoryComparison";
import { shouldWarnAboutFreeLimit } from "@/lib/queries/isFreeLimitReached";
import { areServiceRequestsEnabled } from "@/lib/service-request";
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
  const [admin, categoryComparison, freeLimitReached] = await Promise.all([
    requireAdmin(),
    draft
      ? createClient().then((supabase) =>
          getDraftCategoryComparison(supabase, draft)
        )
      : null,
    createClient().then(shouldWarnAboutFreeLimit)
  ]);

  return (
    <BusinessPlanContent
      initialDraftId={draft ?? null}
      initialSelectedPlan={initialSelectedPlan}
      canPublishTestBusiness={admin.authorized}
      freeLimitReached={freeLimitReached}
      categoryComparison={categoryComparison}
      hasServiceRequests={areServiceRequestsEnabled()}
    />
  );
}
