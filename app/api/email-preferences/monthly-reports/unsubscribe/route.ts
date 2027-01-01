import { NextRequest, NextResponse } from "next/server";

import { updateReportSubscription } from "@/lib/queries/updateReportSubscription";
import { verifyMonthlyReportUnsubscribeToken } from "@/lib/resend/monthlyReportPreferences";

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const tokenValue = formData.get("token");
  const token = typeof tokenValue === "string" ? tokenValue : "";

  let payload = null;

  try {
    payload = verifyMonthlyReportUnsubscribeToken(token);
  } catch (error) {
    console.error("Erro ao validar cancelamento dos relatórios:", error);
  }

  if (!payload) {
    return NextResponse.redirect(
      new URL("/cancelar-relatorios?status=invalid", request.url),
      303
    );
  }

  const { error: updateError } = await updateReportSubscription(
    payload.userId,
    false
  );

  if (updateError) {
    console.error("Erro ao cancelar relatórios mensais:", updateError);

    return NextResponse.redirect(
      new URL("/cancelar-relatorios?status=error", request.url),
      303
    );
  }

  return NextResponse.redirect(
    new URL("/cancelar-relatorios?status=success", request.url),
    303
  );
}
