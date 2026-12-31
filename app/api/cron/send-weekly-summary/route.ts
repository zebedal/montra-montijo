import { NextRequest, NextResponse } from "next/server";

import { buildWeeklySummaryEmail } from "@/lib/emails/weekly-summary";
import { MONTRA_EMAIL } from "@/lib/montra-email";
import { getWeeklySummary } from "@/lib/queries/getWeeklySummary";
import { resend } from "@/lib/resend/server";
import { getSiteUrl } from "@/lib/site-url";
import { getPreviousWeek } from "@/lib/weekly-summary";

/** Resumo interno da semana. Com `?dryRun=true` devolve os números sem enviar. */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;

  if (
    !cronSecret ||
    request.headers.get("authorization") !== `Bearer ${cronSecret}`
  ) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const period = getPreviousWeek();
    const summary = await getWeeklySummary(period);

    if (request.nextUrl.searchParams.get("dryRun") === "true") {
      return NextResponse.json({ success: true, dryRun: true, summary });
    }

    // A chave impede o Resend de enviar duas vezes se a tarefa for repetida.
    const { error } = await resend.emails.send(
      {
        from: "Montra Montijo <geral@montramontijo.pt>",
        to: MONTRA_EMAIL,
        ...buildWeeklySummaryEmail(
          summary,
          `${getSiteUrl()}/admin/reivindicacoes`
        )
      },
      { idempotencyKey: `weekly_summary/${period.key}` }
    );
    if (error) throw new Error(error.message);

    return NextResponse.json({ success: true, week: period.key });
  } catch (error) {
    console.error("Erro ao enviar o resumo semanal:", error);

    return NextResponse.json(
      { error: "Não foi possível enviar o resumo semanal." },
      { status: 500 }
    );
  }
}
