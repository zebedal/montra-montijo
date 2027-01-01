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
import { supabaseAdmin } from "@/lib/supabase/admin";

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

const UNIQUE_VIOLATION = "23505";

type SendMonthlyFreeBusinessReportEmailOnceResult = {
  sent: boolean;
  alreadySent: boolean;
};

/** Reserva o envio antes de o email sair, para nunca sair duas vezes. */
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
}: SendMonthlyFreeBusinessReportEmailOnceParams): Promise<SendMonthlyFreeBusinessReportEmailOnceResult> {
  const emailType = `monthly_free_business_report:${periodKey}`;

  const { data: delivery, error: reserveError } = await supabaseAdmin
    .from("transactional_email_deliveries")
    .insert({
      user_id: userId,
      business_id: businessId,
      email_type: emailType,
      recipient_email: email
    })
    .select("id")
    .single();

  if (reserveError?.code === UNIQUE_VIOLATION) {
    return { sent: false, alreadySent: true };
  }
  if (reserveError) {
    console.error("Erro ao reservar o relatório mensal:", reserveError);
    throw new Error("Não foi possível reservar o relatório mensal.");
  }

  try {
    await sendMonthlyFreeBusinessReportEmail({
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
    });
  } catch (error) {
    await supabaseAdmin
      .from("transactional_email_deliveries")
      .delete()
      .eq("id", delivery.id);
    throw error;
  }

  const { error: updateError } = await supabaseAdmin
    .from("transactional_email_deliveries")
    .update({ sent_at: new Date().toISOString() })
    .eq("id", delivery.id);
  if (updateError) {
    throw new Error(
      "O relatório foi enviado, mas não foi possível guardar o estado."
    );
  }

  return { sent: true, alreadySent: false };
}
