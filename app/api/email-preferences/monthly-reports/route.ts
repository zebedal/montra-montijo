import { NextResponse } from "next/server";
import { z } from "zod";

import { updateReportSubscription } from "@/lib/queries/updateReportSubscription";
import { createClient } from "@/lib/supabase/server";

const bodySchema = z.object({ enabled: z.boolean() });

export async function POST(request: Request) {
  const body = bodySchema.safeParse(await request.json().catch(() => null));

  if (!body.success) {
    return NextResponse.json(
      { error: "O pedido não é válido." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Inicie sessão para alterar esta preferência." },
      { status: 401 }
    );
  }

  const { error } = await updateReportSubscription(user.id, body.data.enabled);

  if (error) {
    console.error("Erro ao alterar a receção dos relatórios:", error);

    return NextResponse.json(
      { error: "Tente novamente dentro de momentos." },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true });
}
