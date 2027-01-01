import { NextRequest, NextResponse } from "next/server";

import { canDeleteDraftImage } from "@/lib/draft-image-cleanup";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { MEDIA_BUCKET } from "@/lib/supabase/config";

const MAX_ROWS_PER_QUERY = 100;
const RETENTION_HOURS = 24;

type DraftImageRow = {
  id: string;
  draft_id: string;
  path: string;
  created_at: string;
  finalized_at: string | null;
};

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
    const cutoff = new Date(Date.now() - RETENTION_HOURS * 60 * 60 * 1000);
    const columns = "id, draft_id, path, created_at, finalized_at";

    /*
     * Dois pedidos separados, para que muitos rascunhos por publicar não
     * impeçam a limpeza dos uploads já finalizados:
     * 1. uploads finalizados há mais de 24 horas;
     * 2. uploads com mais de 24 horas, cujo draft pode já não existir.
     */
    const [finalizedResult, pendingResult] = await Promise.all([
      supabaseAdmin
        .from("business_draft_images")
        .select(columns)
        .lt("finalized_at", cutoff.toISOString())
        .order("created_at", { ascending: true })
        .limit(MAX_ROWS_PER_QUERY),
      supabaseAdmin
        .from("business_draft_images")
        .select(columns)
        .is("finalized_at", null)
        .lt("created_at", cutoff.toISOString())
        .order("created_at", { ascending: true })
        .limit(MAX_ROWS_PER_QUERY)
    ]);
    const imagesError = finalizedResult.error ?? pendingResult.error;

    if (imagesError) {
      console.error("Erro ao obter uploads temporários:", imagesError);

      return NextResponse.json(
        {
          error: "Não foi possível obter os uploads temporários."
        },
        {
          status: 500
        }
      );
    }

    const draftImages = [
      ...(finalizedResult.data ?? []),
      ...(pendingResult.data ?? [])
    ] as DraftImageRow[];

    if (draftImages.length === 0) {
      return NextResponse.json({
        success: true,
        checkedRows: 0,
        deletedFiles: 0,
        deletedRows: 0,
        message: "Não existem uploads temporários para verificar."
      });
    }

    const draftIds = [...new Set(draftImages.map((image) => image.draft_id))];

    const { data: existingDrafts, error: draftsError } = await supabaseAdmin
      .from("business_drafts")
      .select("id")
      .in("id", draftIds);

    if (draftsError) {
      console.error("Erro ao verificar drafts existentes:", draftsError);

      return NextResponse.json(
        {
          error: "Não foi possível verificar os rascunhos existentes."
        },
        {
          status: 500
        }
      );
    }

    const existingDraftIds = new Set(
      (existingDrafts ?? []).map((draft) => draft.id)
    );

    const imagesToDelete = draftImages.filter((image) =>
      canDeleteDraftImage(image, existingDraftIds, cutoff)
    );

    if (imagesToDelete.length === 0) {
      return NextResponse.json({
        success: true,
        checkedRows: draftImages.length,
        deletedFiles: 0,
        deletedRows: 0,
        message: "Não foram encontrados uploads elegíveis para limpeza."
      });
    }

    const storagePaths = imagesToDelete.map((image) => image.path);

    /*
     * Os ficheiros temporários já poderão ter sido movidos durante
     * a publicação. O remove do Storage deve continuar a ser tentado,
     * mas a ausência de um ficheiro não deve impedir a limpeza da BD.
     */
    const { error: storageError } = await supabaseAdmin.storage
      .from(MEDIA_BUCKET)
      .remove(storagePaths);

    if (storageError) {
      console.error("Erro ao remover ficheiros temporários:", storageError);

      return NextResponse.json(
        {
          error: "Não foi possível remover os ficheiros temporários."
        },
        {
          status: 500
        }
      );
    }

    const imageIds = imagesToDelete.map((image) => image.id);

    const { error: rowsDeleteError } = await supabaseAdmin
      .from("business_draft_images")
      .delete()
      .in("id", imageIds);

    if (rowsDeleteError) {
      console.error("Erro ao apagar registos temporários:", rowsDeleteError);

      return NextResponse.json(
        {
          error:
            "Os ficheiros foram removidos, mas os registos não puderam ser apagados."
        },
        {
          status: 500
        }
      );
    }

    const orphanCount = imagesToDelete.filter(
      (image) => !existingDraftIds.has(image.draft_id)
    ).length;

    const finalizedCount = imagesToDelete.length - orphanCount;

    return NextResponse.json({
      success: true,
      checkedRows: draftImages.length,
      deletedFiles: storagePaths.length,
      deletedRows: imageIds.length,
      deletedOrphans: orphanCount,
      deletedFinalized: finalizedCount,
      cutoff: cutoff.toISOString()
    });
  } catch (error) {
    console.error("Erro inesperado durante a limpeza:", error);

    return NextResponse.json(
      {
        error: "Ocorreu um erro inesperado durante a limpeza."
      },
      {
        status: 500
      }
    );
  }
}
