import { NextResponse } from "next/server";

import { appErrorSchema } from "@/lib/app-error";
import { sendAppErrorEmail } from "@/lib/resend/sendAppErrorEmail";

const MAX_BODY = 10_000;

/** A app diz que falhou. Não pede sessão: pode falhar antes de haver uma. */
export async function POST(request: Request) {
  try {
    const body = await request.text();
    const parsed =
      body.length <= MAX_BODY
        ? appErrorSchema.safeParse(JSON.parse(body))
        : null;

    if (!parsed?.success) {
      return NextResponse.json({ error: "Aviso inválido." }, { status: 400 });
    }

    console.error("Erro na app:", parsed.data);
    await sendAppErrorEmail(parsed.data);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Aviso inválido." }, { status: 400 });
    }
    console.error("Erro ao avisar de um erro na app:", error);
    return NextResponse.json(
      { error: "Não foi possível enviar o aviso." },
      { status: 500 }
    );
  }
}
