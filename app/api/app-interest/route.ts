import { NextResponse } from "next/server";

import { appInterestSchema, saveAppInterest } from "@/lib/app-interest";
import { isHoneypotTriggered } from "@/lib/honeypot";
import { resend } from "@/lib/resend/server";
import { TERRA } from "@/lib/terra";

export async function POST(request: Request) {
  const segmentId = TERRA.appInterestSegmentId;
  if (!segmentId) {
    return NextResponse.json({ error: "Não disponível." }, { status: 404 });
  }

  const parsed = appInterestSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Indique um email válido." },
      { status: 400 }
    );
  }

  if (isHoneypotTriggered(parsed.data.website)) {
    return NextResponse.json({ success: true });
  }

  try {
    await saveAppInterest(resend.contacts, segmentId, parsed.data.email);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erro ao guardar o interesse na app:", error);
    return NextResponse.json(
      { error: "Não foi possível guardar o email. Tente novamente." },
      { status: 502 }
    );
  }
}
