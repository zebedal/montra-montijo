import { NextResponse, type NextRequest } from "next/server";

import { supabaseAdmin } from "@/lib/supabase/admin";

/** Apaga de vez os pedidos de serviço que já passaram do prazo. */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (
    !cronSecret ||
    request.headers.get("authorization") !== `Bearer ${cronSecret}`
  ) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { data, error } = await supabaseAdmin.rpc("purge_service_requests");
  if (error) {
    console.error("Erro ao apagar pedidos de serviço:", error.code);
    return NextResponse.json(
      { error: "Não foi possível apagar os pedidos." },
      { status: 500 }
    );
  }
  return NextResponse.json({ success: true, deleted: data });
}
