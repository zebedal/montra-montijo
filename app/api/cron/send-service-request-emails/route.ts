import { NextResponse, type NextRequest } from "next/server";

import { sendDueServiceRequestEmails } from "@/lib/resend/sendServiceRequestEmails";

export const maxDuration = 60;

/**
 * Avisa quem ficou sem resposta ao fim de 24 horas, pergunta dois dias depois
 * se já resolveu e volta a tentar os avisos aos negócios que falharam.
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (
    !cronSecret ||
    request.headers.get("authorization") !== `Bearer ${cronSecret}`
  ) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const result = await sendDueServiceRequestEmails();
    return NextResponse.json(
      { success: result.failed === 0, ...result },
      { status: result.failed === 0 ? 200 : 500 }
    );
  } catch (error) {
    console.error(
      "Erro nos emails dos pedidos:",
      error instanceof Error ? error.message : "desconhecido"
    );
    return NextResponse.json(
      { error: "Não foi possível enviar os emails." },
      { status: 500 }
    );
  }
}
