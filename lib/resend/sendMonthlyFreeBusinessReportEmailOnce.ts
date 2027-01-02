import "server-only";

import {
  sendMonthlyFreeBusinessReportEmail,
  type MonthlyReportInsights
} from "@/lib/resend/sendMonthlyFreeBusinessReportEmail";
import type { MonthlyReportSuggestion } from "@/lib/monthly-report";
import {
  createMonthlyReportUnsubscribeToken,
  getMonthlyReportSiteUrl
} from "@/lib/resend/monthlyReportPreferences";
import { sendOncePerBusiness } from "@/lib/resend/sendOncePerBusiness";

type SendMonthlyFreeBusinessReportEmailOnceParams = {
  userId: string;
  businessId: string;
  email: string;
  businessName: string;
  businessSlug: string;
  periodKey: string;
  periodLabel: string;
  pageViews: number;
  interactions: number;
  directionsClicks: number;
  plan: "free" | "featured" | "premium";
  insights: MonthlyReportInsights;
  suggestion: MonthlyReportSuggestion | null;
};

export async function sendMonthlyFreeBusinessReportEmailOnce({
  userId,
  businessId,
  email,
  businessName,
  businessSlug,
  periodKey,
  periodLabel,
  pageViews,
  interactions,
  directionsClicks,
  plan,
  insights,
  suggestion
}: SendMonthlyFreeBusinessReportEmailOnceParams) {
  return sendOncePerBusiness({
    emailType: `monthly_free_business_report:${periodKey}`,
    userId,
    businessId,
    email,
    send: () =>
      sendMonthlyFreeBusinessReportEmail({
        email,
        businessName,
        businessSlug,
        periodLabel,
        pageViews,
        interactions,
        directionsClicks,
        businessId,
        plan,
        insights,
        suggestion,
        unsubscribeUrl: `${getMonthlyReportSiteUrl()}/cancelar-relatorios?token=${encodeURIComponent(
          createMonthlyReportUnsubscribeToken(userId)
        )}`
      })
  });
}
