import { NextResponse } from "next/server";

import {
  hasActiveRenewal,
  hasSubscriptionToCancel
} from "@/lib/stripe/subscription-status";
import { stripe } from "@/lib/stripe/server";
import { getStoreSubscriptions } from "@/lib/store/getStoreSubscriptions";
import {
  getStoreBillingWarning,
  hasStoreRenewal
} from "@/lib/store/store-subscription";
import { createRequestClient } from "@/lib/supabase/request";
import { deleteBusinessFiles } from "@/lib/server/deleteBusinessFiles";
import { supabaseAdmin } from "@/lib/supabase/admin";

type RequestBody = {
  businessId: string;
  /** O dono já leu que a loja do telemóvel continua a cobrar. */
  acceptStoreBilling?: boolean;
};

export async function DELETE(request: Request) {
  try {
    const { businessId, acceptStoreBilling } = (await request.json()) as RequestBody;

    if (!businessId) {
      return NextResponse.json({ error: "Negócio inválido." }, { status: 400 });
    }

    const supabase = await createRequestClient(request);

    const {
      data: { user },
      error: userError
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    /**
     * Confirmar propriedade e obter dados necessários.
     */
    const { data: business, error: businessError } = await supabaseAdmin
      .from("businesses")
      .select(
        `
        id,
        user_id,
        name,
        plan,
        stripe_subscription_id,
        subscription_status,
        cancel_at_period_end
      `
      )
      .eq("id", businessId)
      .eq("user_id", user.id)
      .single();

    if (businessError || !business) {
      return NextResponse.json(
        { error: "Negócio não encontrado." },
        { status: 404 }
      );
    }

    /**
     * Um plano pago com renovação ativa não pode ser apagado.
     */
    if (hasActiveRenewal(business)) {
      return NextResponse.json(
        {
          error:
            "Cancele primeiro a renovação da subscrição antes de apagar este negócio.",
          code: "ACTIVE_SUBSCRIPTION"
        },
        { status: 409 }
      );
    }

    /**
     * Uma compra feita na app só o dono a pode cancelar, na loja.
     */
    const purchase = (await getStoreSubscriptions([business.id])).get(
      business.id
    );

    if (hasStoreRenewal(purchase) && acceptStoreBilling !== true) {
      return NextResponse.json(
        {
          error: getStoreBillingWarning(purchase.store),
          code: "STORE_SUBSCRIPTION"
        },
        { status: 409 }
      );
    }

    /**
     * Terminar já no Stripe uma subscrição com cancelamento agendado
     * ou com pagamentos em falta.
     */
    if (
      business.stripe_subscription_id &&
      hasSubscriptionToCancel(business)
    ) {
      await stripe.subscriptions.cancel(business.stripe_subscription_id);
    }

    /**
     * Desligar os pagamentos, que não se apagam com o negócio. O horário, as
     * imagens e o resto apagam-se com ele: se algo falhar antes, a página
     * continua completa.
     */
    const { error: checkoutUpdateError } = await supabaseAdmin
      .from("stripe_checkouts")
      .update({
        business_id: null
      })
      .eq("business_id", business.id);

    if (checkoutUpdateError) {
      console.error(
        "Erro ao limpar a referência em stripe_checkouts:",
        checkoutUpdateError
      );

      return NextResponse.json(
        {
          error: "Não foi possível remover a associação ao pagamento."
        },
        {
          status: 500
        }
      );
    }

    /**
     * Apagar o negócio.
     */
    const { error: businessDeleteError } = await supabaseAdmin
      .from("businesses")
      .delete()
      .eq("id", business.id)
      .eq("user_id", user.id);

    if (businessDeleteError) {
      console.error(businessDeleteError);

      return NextResponse.json(
        { error: "Não foi possível apagar o negócio." },
        { status: 500 }
      );
    }

    await deleteBusinessFiles(business.id);

    return NextResponse.json({
      success: true,
      message: "Negócio apagado com sucesso."
    });
  } catch (error) {
    console.error("Erro ao apagar o negócio:", error);

    return NextResponse.json(
      { error: "Não foi possível apagar o negócio." },
      { status: 500 }
    );
  }
}
