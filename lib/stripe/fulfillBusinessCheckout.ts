import type Stripe from "stripe";

import { sendBusinessPublishedEmailOnce } from "@/lib/resend/sendBusinessPublishedEmailOnce";
import { sendBusinessListingInvitationEmailOnce } from "@/lib/resend/sendBusinessListingInvitationEmailOnce";
import { sendNewBusinessNotificationEmailOnce } from "@/lib/resend/sendNewBusinessNotificationEmailOnce";
import { stripe } from "@/lib/stripe/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

import {
  getBusinessDraft,
  moveDraftAssets,
  publishBusiness
} from "@/lib/helpers";

import { finalizeBusinessDraftUploads } from "@/lib/server/finalizeBusinessDraftUploads";
import type { PaidBusinessPlan } from "@/lib/business-plan";
import {
  canActivateFromCheckout,
  isCheckoutPaymentAccepted
} from "@/lib/stripe/subscription-status";
import { getBusinessPlanFromPriceId } from "@/lib/stripe/businessPlanPrices";
import { isHoneypotTriggered } from "@/lib/honeypot";

const CLAIM_TIMEOUT_MS = 5 * 60 * 1000;

type FulfillBusinessCheckoutResult = {
  businessId: string;
  alreadyProcessed: boolean;
};

export async function fulfillBusinessCheckout(
  session: Stripe.Checkout.Session
): Promise<FulfillBusinessCheckoutResult> {
  const { data: checkout, error: checkoutError } = await supabaseAdmin
    .from("stripe_checkouts")
    .select(
      `
        session_id,
        draft_id,
        status,
        business_id
      `
    )
    .eq("session_id", session.id)
    .maybeSingle();

  if (checkoutError) {
    console.error("Erro ao obter o checkout:", checkoutError);

    throw new Error("Não foi possível obter o checkout.");
  }

  if (!checkout) {
    throw new Error("Checkout não encontrado.");
  }

  /*
   * Esta sessão já foi processada anteriormente.
   *
   * Não voltamos a criar o negócio, mas tentamos garantir
   * que o email de publicação foi enviado.
   */
  if (checkout.business_id) {
    await trySendBusinessPublishedEmail(checkout.business_id);

    return {
      businessId: checkout.business_id,
      alreadyProcessed: true
    };
  }

  // Apagar um negócio desliga-o do pagamento, mas o pagamento já foi usado.
  if (checkout.status === "completed") {
    throw new Error("O negócio deste pagamento já foi publicado e apagado.");
  }

  if (session.mode !== "subscription") {
    throw new Error("A sessão Stripe não corresponde a uma subscrição.");
  }

  if (!isCheckoutPaymentAccepted(session)) {
    throw new Error("O pagamento do checkout ainda não foi confirmado.");
  }

  const subscriptionId =
    typeof session.subscription === "string"
      ? session.subscription
      : session.subscription?.id;

  if (!subscriptionId) {
    throw new Error("A sessão Stripe não contém uma subscrição.");
  }

  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const requestedPlan: PaidBusinessPlan =
    session.metadata?.plan === "premium" ? "premium" : "featured";
  const plan = getBusinessPlanFromPriceId(
    subscription.items.data[0]?.price.id
  );

  if (!plan || plan !== requestedPlan) {
    throw new Error("O preço da subscrição não corresponde ao plano escolhido.");
  }

  if (!canActivateFromCheckout(subscription.status)) {
    throw new Error("A subscrição deste pagamento já não está ativa.");
  }

  const currentPeriodEnd =
    subscription.items.data[0]?.current_period_end ?? null;

  console.log("1 - Checkout encontrado");

  const { userId, draft } = await getBusinessDraft(
    supabaseAdmin,
    checkout.draft_id
  );

  if (isHoneypotTriggered(draft.form.contactFax)) {
    throw new Error("O formulário foi rejeitado pela proteção anti-spam.");
  }

  console.log("2 - Draft obtido");

  await claimCheckout(session.id);

  const businessId = crypto.randomUUID();

  try {
    const assets = await moveDraftAssets({
      supabaseAdmin,
      draftId: checkout.draft_id,
      businessId,
      draft
    });

    console.log("3 - Assets movidos");

    await publishBusiness({
      supabaseAdmin,
      businessId,
      userId,
      draft: {
        ...draft,
        logoUrl: assets.logoUrl,
        imageUrls: assets.imageUrls
      },
      isFeatured: true
    });

    console.log("4 - Business publicado");

    const { error: subscriptionUpdateError } = await supabaseAdmin
      .from("businesses")
      .update({
        plan,
        stripe_subscription_id: subscription.id,
        subscription_status: subscription.status,
        cancel_at_period_end: subscription.cancel_at_period_end,
        current_period_end: currentPeriodEnd
          ? new Date(currentPeriodEnd * 1000).toISOString()
          : null
      })
      .eq("id", businessId);

    if (subscriptionUpdateError) {
      console.error(
        "Erro ao guardar dados da subscrição:",
        subscriptionUpdateError
      );

      throw new Error("Não foi possível guardar os dados da subscrição.");
    }

    console.log("5 - Subscrição associada ao negócio");

    const { error: checkoutUpdateError } = await supabaseAdmin
      .from("stripe_checkouts")
      .update({
        status: "completed",
        business_id: businessId,
        processed_at: new Date().toISOString()
      })
      .eq("session_id", session.id);

    if (checkoutUpdateError) {
      console.error("Erro ao atualizar o checkout:", checkoutUpdateError);

      throw new Error("Não foi possível atualizar o checkout.");
    }
  } catch (error) {
    // Sem isto, uma nova tentativa publicaria uma segunda página igual.
    await supabaseAdmin.from("businesses").delete().eq("id", businessId);

    // Liberta o checkout, para o Stripe ou o utilizador poderem tentar de novo.
    await supabaseAdmin
      .from("stripe_checkouts")
      .update({ status: "processing", processed_at: null })
      .eq("session_id", session.id)
      .eq("status", "publishing");

    throw error;
  }

  console.log("6 - Checkout atualizado");

  /*
   * O negócio e o checkout já estão concluídos.
   *
   * Uma falha no email não deve transformar um pagamento
   * e uma publicação bem-sucedidos num erro do webhook.
   */
  await trySendBusinessPublishedEmail(businessId);

  console.log("7 - Email de publicação verificado");

  await finalizeBusinessDraftUploads(checkout.draft_id);

  console.log("8 - Uploads temporários finalizados");

  return {
    businessId,
    alreadyProcessed: false
  };
}

/*
 * O aviso do Stripe pode chegar repetido, ou ao mesmo tempo que o botão
 * "Tentar novamente". Só um dos pedidos fica com o checkout, para não publicar
 * o mesmo negócio duas vezes. Uma tentativa interrompida é libertada ao fim de
 * CLAIM_TIMEOUT_MS.
 */
async function claimCheckout(sessionId: string) {
  const staleBefore = new Date(Date.now() - CLAIM_TIMEOUT_MS).toISOString();

  const { data, error } = await supabaseAdmin
    .from("stripe_checkouts")
    .update({ status: "publishing", processed_at: new Date().toISOString() })
    .eq("session_id", sessionId)
    .is("business_id", null)
    .or(
      `status.eq.processing,and(status.eq.publishing,processed_at.lt.${staleBefore})`
    )
    .select("session_id")
    .maybeSingle();

  if (error) {
    console.error("Erro ao reservar o checkout:", error);

    throw new Error("Não foi possível reservar o checkout.");
  }

  if (!data) {
    throw new Error("A publicação deste negócio já está em curso.");
  }
}

/*
 * Obtém os dados finais diretamente da tabela businesses.
 *
 * Desta forma não dependemos dos nomes exatos dos campos
 * existentes no draft depois da publicação.
 */
async function trySendBusinessPublishedEmail(businessId: string) {
  try {
    const { data: business, error: businessError } = await supabaseAdmin
      .from("businesses")
      .select("id, user_id, name, slug, plan, email")
      .eq("id", businessId)
      .maybeSingle();

    if (businessError) {
      throw businessError;
    }

    if (!business) {
      throw new Error("Negócio não encontrado.");
    }

    if (
      process.env.ADMIN_USER_ID &&
      business.user_id === process.env.ADMIN_USER_ID &&
      business.email
    ) {
      try {
        await sendBusinessListingInvitationEmailOnce({
          userId: business.user_id,
          businessId: business.id,
          email: business.email,
          businessName: business.name,
          businessSlug: business.slug
        });
      } catch (invitationError) {
        console.error(
          "Negócio publicado, mas falhou o convite de reivindicação:",
          invitationError
        );
      }
    }

    const {
      data: { user },
      error: userError
    } = await supabaseAdmin.auth.admin.getUserById(business.user_id);

    if (userError) {
      throw userError;
    }

    if (!user?.email) {
      throw new Error("O utilizador não tem um email associado.");
    }

    const result = await sendBusinessPublishedEmailOnce({
      userId: business.user_id,
      businessId: business.id,
      email: user.email,
      businessName: business.name,
      businessSlug: business.slug,
      plan: business.plan
    });

    console.log(
      result.alreadySent
        ? "Email de publicação já tinha sido enviado."
        : "Email de publicação enviado com sucesso.",
      {
        businessId: business.id,
        userId: business.user_id
      }
    );

    await sendNewBusinessNotificationEmailOnce({
      userId: business.user_id,
      businessId: business.id,
      businessName: business.name,
      businessSlug: business.slug,
      creatorEmail: user.email,
      plan: business.plan
    });
  } catch (emailError) {
    /*
     * O negócio já foi publicado.
     *
     * Uma falha no Resend, na consulta do utilizador
     * ou no registo do envio não deve falhar o checkout.
     */
    console.error(
      "Negócio publicado, mas falhou o email de publicação:",
      emailError
    );
  }
}
