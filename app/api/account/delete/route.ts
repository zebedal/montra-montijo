import { NextResponse } from "next/server";

import { supabaseAdmin } from "@/lib/supabase/admin";
import { createRequestClient } from "@/lib/supabase/request";
import { MEDIA_BUCKET } from "@/lib/supabase/config";
import { MONTRA_EMAIL } from "@/lib/montra-email";
import { accountHasDataElsewhere } from "@/lib/queries/accountHasDataElsewhere";
import { closeUnfinishedCheckouts } from "@/lib/stripe/closeUnfinishedCheckouts";
import { hasSubscriptionToCancel } from "@/lib/stripe/subscription-status";

/**
 * Dados ligados à conta e não a um negócio. Apagar o login leva-os atrás; quando
 * o login fica, são apagados um a um, com o perfil no fim.
 */
const ACCOUNT_TABLES = [
  ["favorites", "user_id"],
  ["business_claims", "claimant_user_id"],
  ["business_quote_requests", "owner_user_id"],
  ["business_draft_images", "user_id"],
  ["business_drafts", "user_id"],
  ["transactional_email_deliveries", "user_id"],
  ["profiles", "id"]
] as const;

type DeleteAccountBody = {
  confirmation?: string;
};

type BusinessRow = {
  id: string;
  logo_url: string | null;
  plan: string;
  stripe_subscription_id: string | null;
  subscription_status: string | null;
};

function getAccountStoragePaths(paths: (string | null)[]) {
  return [...new Set(paths.filter((path): path is string => Boolean(path)))];
}

export async function DELETE(request: Request) {
  let body: DeleteAccountBody;

  try {
    body = (await request.json()) as DeleteAccountBody;
  } catch {
    return NextResponse.json(
      {
        error: "O pedido de eliminação é inválido."
      },
      {
        status: 400
      }
    );
  }

  if (body.confirmation !== "ELIMINAR") {
    return NextResponse.json(
      {
        error: "A confirmação de eliminação não é válida."
      },
      {
        status: 400
      }
    );
  }

  const supabase = await createRequestClient(request);

  const {
    data: { user },
    error: userError
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json(
      {
        error: "A sua sessão terminou. Inicie sessão novamente."
      },
      {
        status: 401
      }
    );
  }

  const { data: businessesData, error: businessesError } = await supabaseAdmin
    .from("businesses")
    .select(
      `
        id,
        logo_url,
        plan,
        stripe_subscription_id,
        subscription_status
      `
    )
    .eq("user_id", user.id);

  if (businessesError) {
    console.error(
      "Erro ao obter os negócios antes de eliminar a conta:",
      businessesError
    );

    return NextResponse.json(
      {
        error: "Não foi possível verificar os dados associados à conta."
      },
      {
        status: 500
      }
    );
  }

  const businesses = (businessesData ?? []) as BusinessRow[];

  // Só uma subscrição já terminada no Stripe deixa de ser cobrada.
  if (businesses.some(hasSubscriptionToCancel)) {
    return NextResponse.json(
      {
        error:
          "Existe uma subscrição ativa ou com pagamentos pendentes. Cancele e regularize a subscrição antes de eliminar a conta."
      },
      {
        status: 409
      }
    );
  }

  const businessIds = businesses.map((business) => business.id);

  const [imagesResult, campaignsResult, draftsResult, draftImagesResult] =
    await Promise.all([
      supabaseAdmin
        .from("business_images")
        .select("url")
        .in("business_id", businessIds),
      supabaseAdmin
        .from("business_campaigns")
        .select("image_path")
        .in("business_id", businessIds),
      supabaseAdmin.from("business_drafts").select("id").eq("user_id", user.id),
      supabaseAdmin
        .from("business_draft_images")
        .select("path")
        .eq("user_id", user.id)
    ]);
  const relatedDataError =
    imagesResult.error ??
    campaignsResult.error ??
    draftsResult.error ??
    draftImagesResult.error;

  if (relatedDataError) {
    console.error(
      "Erro ao obter os dados antes de eliminar a conta:",
      relatedDataError
    );

    return NextResponse.json(
      {
        error: "Não foi possível verificar os dados associados à conta."
      },
      {
        status: 500
      }
    );
  }

  const storagePaths = getAccountStoragePaths([
    ...businesses.map((business) => business.logo_url),
    ...(imagesResult.data ?? []).map((image) => image.url),
    ...(campaignsResult.data ?? []).map((campaign) => campaign.image_path),
    ...(draftImagesResult.data ?? []).map((image) => image.path)
  ]);

  const draftIds = (draftsResult.data ?? []).map((draft) => draft.id);
  let keepsLogin: boolean;

  // Antes de apagar seja o que for: depois já não há como voltar atrás.
  try {
    keepsLogin = await accountHasDataElsewhere(user.id);

    const { data: checkouts, error: checkoutsError } = await supabaseAdmin
      .from("stripe_checkouts")
      .select("session_id")
      .in("draft_id", draftIds)
      .neq("status", "completed");

    if (checkoutsError) throw checkoutsError;

    const isClosed = await closeUnfinishedCheckouts(
      checkouts.map((checkout) => checkout.session_id)
    );

    if (!isClosed) {
      return NextResponse.json(
        {
          error: `Há um pagamento seu cujo negócio ainda não foi publicado. Contacte-nos através de ${MONTRA_EMAIL} antes de eliminar a conta.`
        },
        {
          status: 409
        }
      );
    }
  } catch (error) {
    console.error("Erro nas verificações antes de eliminar a conta:", error);

    return NextResponse.json(
      {
        error:
          "Não foi possível verificar os dados associados à conta. Nada foi eliminado."
      },
      {
        status: 500
      }
    );
  }

  /*
   * Os pagamentos iniciados apontam para os rascunhos e negócios. Sem os
   * remover primeiro, a base de dados recusa apagar a conta.
   */
  for (const [column, ids] of [
    ["business_id", businessIds],
    ["draft_id", draftIds]
  ] as const) {
    if (ids.length === 0) continue;

    const { error: checkoutsError } = await supabaseAdmin
      .from("stripe_checkouts")
      .delete()
      .in(column, ids);

    if (checkoutsError) {
      console.error("Erro ao remover os pagamentos da conta:", checkoutsError);

      return NextResponse.json(
        {
          error: "Não foi possível remover os pagamentos associados à conta."
        },
        {
          status: 500
        }
      );
    }
  }

  if (businessIds.length > 0) {
    const { error: deleteBusinessesError } = await supabaseAdmin
      .from("businesses")
      .delete()
      .in("id", businessIds);

    if (deleteBusinessesError) {
      console.error(
        "Erro ao eliminar os negócios da conta:",
        deleteBusinessesError
      );

      return NextResponse.json(
        {
          error: "Não foi possível eliminar os negócios associados à conta."
        },
        {
          status: 500
        }
      );
    }
  }

  const { error: deleteUserError } = keepsLogin
    ? await deleteAccountData(user.id)
    : await supabaseAdmin.auth.admin.deleteUser(user.id);

  if (deleteUserError) {
    console.error(
      "Erro ao eliminar o utilizador ou os seus dados:",
      deleteUserError
    );

    return NextResponse.json(
      {
        error:
          `Os dados foram removidos, mas não foi possível concluir a eliminação da conta. Contacte-nos através de ${MONTRA_EMAIL}.`
      },
      {
        status: 500
      }
    );
  }

  // Só no fim: um ficheiro a mais é menos grave do que uma página sem imagens.
  if (storagePaths.length > 0) {
    const { error: storageError } = await supabaseAdmin.storage
      .from(MEDIA_BUCKET)
      .remove(storagePaths);

    if (storageError) {
      console.error(
        "Conta eliminada, mas alguns ficheiros ficaram no Storage:",
        storageError
      );
    }
  }

  return NextResponse.json({
    success: true,
    keepsLogin
  });
}

/** O login continua a servir noutro site: sai só o que é deste. */
async function deleteAccountData(userId: string) {
  // Num negócio transferido, o pedido é do novo dono: só se tira a referência.
  const { error: ownerError } = await supabaseAdmin
    .from("business_claims")
    .update({ current_owner_user_id: null })
    .eq("current_owner_user_id", userId);

  if (ownerError) return { error: ownerError };

  for (const [table, column] of ACCOUNT_TABLES) {
    const { error } = await supabaseAdmin
      .from(table)
      .delete()
      .eq(column, userId);

    if (error) return { error };
  }

  return { error: null };
}
