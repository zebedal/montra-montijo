import { NextResponse } from "next/server";

import { deleteBusinessFiles } from "@/lib/server/deleteBusinessFiles";
import { getStoreSubscriptions } from "@/lib/store/getStoreSubscriptions";
import {
  getStoreBillingWarning,
  hasStoreRenewal
} from "@/lib/store/store-subscription";
import { stripe } from "@/lib/stripe/server";
import {
  hasActiveRenewal,
  hasSubscriptionToCancel
} from "@/lib/stripe/subscription-status";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createRequestClient } from "@/lib/supabase/request";
import { MONTRA_EMAIL } from "@/lib/montra-email";

type DeleteAccountBody = {
  confirmation?: string;
  /** A pessoa já leu que a loja do telemóvel continua a cobrar. */
  acceptStoreBilling?: boolean;
};

type BusinessRow = {
  id: string;
  plan: string;
  stripe_subscription_id: string | null;
  subscription_status: string | null;
  cancel_at_period_end: boolean | null;
};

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
        plan,
        stripe_subscription_id,
        subscription_status,
        cancel_at_period_end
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

  // A mesma regra de apagar um negócio: quem já cancelou pode sair logo.
  if (businesses.some(hasActiveRenewal)) {
    return NextResponse.json(
      {
        error:
          "Existe uma subscrição com renovação ativa. Cancele primeiro a renovação antes de eliminar a conta."
      },
      {
        status: 409
      }
    );
  }

  const businessIds = businesses.map((business) => business.id);

  // Uma compra feita na app só a própria pessoa a pode cancelar, na loja.
  if (body.acceptStoreBilling !== true) {
    try {
      const purchases = await getStoreSubscriptions(businessIds);
      const renewing = [...purchases.values()].find(hasStoreRenewal);

      if (renewing) {
        return NextResponse.json(
          {
            error: getStoreBillingWarning(renewing),
            code: "STORE_SUBSCRIPTION"
          },
          { status: 409 }
        );
      }
    } catch (error) {
      console.error("Erro ao obter as compras feitas na app:", error);

      return NextResponse.json(
        {
          error: "Não foi possível verificar os dados associados à conta."
        },
        {
          status: 500
        }
      );
    }
  }

  const [draftsResult, draftImagesResult] = await Promise.all([
    supabaseAdmin.from("business_drafts").select("id").eq("user_id", user.id),
    supabaseAdmin
      .from("business_draft_images")
      .select("path")
      .eq("user_id", user.id)
  ]);
  const relatedDataError = draftsResult.error ?? draftImagesResult.error;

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

  const draftPaths = [
    ...new Set((draftImagesResult.data ?? []).map((image) => image.path))
  ].filter((path): path is string => Boolean(path));

  // Antes de apagar: sem o negócio, já ninguém conseguia parar a cobrança.
  try {
    for (const business of businesses) {
      if (business.stripe_subscription_id && hasSubscriptionToCancel(business)) {
        await stripe.subscriptions.cancel(business.stripe_subscription_id);
      }
    }
  } catch (error) {
    console.error("Erro ao terminar as subscrições da conta:", error);

    return NextResponse.json(
      {
        error:
          "Não foi possível terminar a subscrição. A conta não foi eliminada. Tente novamente."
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
  const draftIds = (draftsResult.data ?? []).map((draft) => draft.id);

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

  const { error: deleteUserError } = await supabaseAdmin.auth.admin.deleteUser(
    user.id
  );

  if (deleteUserError) {
    console.error(
      "Erro ao eliminar o utilizador do Supabase Auth:",
      deleteUserError
    );

    return NextResponse.json(
      {
        error: `Os dados foram removidos, mas não foi possível concluir a eliminação da conta. Contacte-nos através de ${MONTRA_EMAIL}.`
      },
      {
        status: 500
      }
    );
  }

  // Só no fim: um ficheiro a mais é menos grave do que uma página sem imagens.
  for (const businessId of businessIds) await deleteBusinessFiles(businessId);

  if (draftPaths.length > 0) {
    const { error: storageError } = await supabaseAdmin.storage
      .from("business-media")
      .remove(draftPaths);

    if (storageError) {
      console.error(
        "Conta eliminada, mas alguns ficheiros ficaram no Storage:",
        storageError
      );
    }
  }

  return NextResponse.json({
    success: true
  });
}
