import { NextRequest, NextResponse } from "next/server";

import { fetchMontijoEvents } from "@/lib/rss/events";
import { buildEventRows } from "@/lib/rss/event-rows";
import { fetchAllRows } from "@/lib/fetch-all-rows";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  const authorization = request.headers.get("authorization");

  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authorization !== `Bearer ${cronSecret}`) {
    return NextResponse.json(
      {
        error: "Não autorizado."
      },
      {
        status: 401
      }
    );
  }

  try {
    const events = await fetchMontijoEvents();

    if (events.length === 0) {
      return NextResponse.json({
        success: true,
        received: 0,
        synchronized: 0,
        message: "O RSS não devolveu eventos válidos."
      });
    }

    // Os eventos já guardados mantêm o seu slug, e os novos não o repetem.
    const { data: storedEvents, error: existingError } = await fetchAllRows(
      (from, to) =>
        supabaseAdmin
          .from("events")
          .select("source_guid, slug")
          .order("id", { ascending: true })
          .range(from, to)
    );

    if (existingError) {
      console.error("Erro ao obter eventos existentes:", existingError);

      return NextResponse.json(
        {
          error: "Não foi possível verificar os eventos existentes."
        },
        {
          status: 500
        }
      );
    }

    const rows = buildEventRows({ events, storedEvents });

    const { data: synchronizedEvents, error } = await supabaseAdmin
      .from("events")
      .upsert(rows, {
        onConflict: "source_guid"
      })
      .select("id, title, slug, event_date");

    if (error) {
      console.error("Erro ao sincronizar eventos:", error);

      return NextResponse.json(
        {
          error: "Não foi possível sincronizar os eventos."
        },
        {
          status: 500
        }
      );
    }

    return NextResponse.json({
      success: true,
      received: events.length,
      synchronized: synchronizedEvents?.length ?? 0
    });
  } catch (error) {
    console.error("Erro inesperado ao sincronizar eventos:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Ocorreu um erro inesperado."
      },
      {
        status: 500
      }
    );
  }
}
