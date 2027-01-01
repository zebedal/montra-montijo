import { NextResponse, type NextRequest } from "next/server";

import { hoursAgo } from "@/lib/abuse-limits";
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

  // O registo dos emails tem o endereço de quem pediu: sai no mesmo prazo.
  const { error: emailsError } = await supabaseAdmin
    .from("transactional_email_deliveries")
    .delete()
    .like("email_type", "service_request_%")
    .lt("created_at", hoursAgo(60 * 24));
  if (emailsError) {
    console.error("Erro ao apagar registos de emails:", emailsError.code);
    return NextResponse.json(
      { error: "Não foi possível apagar os registos dos emails." },
      { status: 500 }
    );
  }
  return NextResponse.json({ success: true, deleted: data });
}
