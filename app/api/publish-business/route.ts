import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";

import {
  hoursAgo,
  isDraftTooLarge,
  MAX_BUSINESSES_PER_DAY
} from "@/lib/abuse-limits";
import { FREE_LIMIT_ERROR } from "@/lib/free-business-limit";
import {
  EXISTING_BUSINESS_ERROR,
  moveDraftAssets,
  publishBusiness,
  validateExistingBusiness
} from "@/lib/helpers";
import { isFreeLimitReached } from "@/lib/queries/isFreeLimitReached";
import { sendBusinessPublishedEmailOnce } from "@/lib/resend/sendBusinessPublishedEmailOnce";
import { sendNewBusinessNotificationEmailOnce } from "@/lib/resend/sendNewBusinessNotificationEmailOnce";
import { finalizeBusinessDraftUploads } from "@/lib/server/finalizeBusinessDraftUploads";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createRequestClient } from "@/lib/supabase/request";
import { isHoneypotTriggered } from "@/lib/honeypot";

export async function POST(req: Request) {
  const supabase = await createRequestClient(req);

  try {
    const { draftId, isTest, testPlan } = await req.json();

    if (!draftId) {
      return NextResponse.json({ error: "DraftId em falta." }, { status: 400 });
    }

    /**
     * AUTH
     */
    const {
      data: { user },
      error: authError
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const isHiddenTestBusiness = isTest === true;
    const hiddenTestPlan = testPlan === "premium" ? "premium" : "free";

    if (
      isHiddenTestBusiness &&
      (!process.env.ADMIN_USER_ID || user.id !== process.env.ADMIN_USER_ID)
    ) {
      return NextResponse.json(
        {
          error: "Não tem permissão para criar negócios de teste."
        },
        {
          status: 403
        }
      );
    }

    /**
     * GET DRAFT
     */
    const { data: draft, error: draftError } = await supabaseAdmin
      .from("business_drafts")
      .select("data")
      .eq("id", draftId)
      .eq("user_id", user.id)
      .single();

    if (draftError || !draft) {
      return NextResponse.json({ error: "Rascunho inválido." }, { status: 404 });
    }

    if (isHoneypotTriggered(draft.data?.form?.contactFax)) {
      return NextResponse.json(
        { error: "Não foi possível publicar o negócio." },
        { status: 400 }
      );
    }

    if (isDraftTooLarge(draft.data)) {
      return NextResponse.json(
        { error: "O formulário tem demasiado texto ou demasiadas imagens." },
        { status: 400 }
      );
    }

    if (user.id !== process.env.ADMIN_USER_ID) {
      const { count, error: countError } = await supabaseAdmin
        .from("businesses")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .gte("created_at", hoursAgo(24));

      if (!countError && (count ?? 0) >= MAX_BUSINESSES_PER_DAY) {
        return NextResponse.json(
          {
            error: `Só pode publicar ${MAX_BUSINESSES_PER_DAY} negócios por dia. Tente novamente amanhã.`
          },
          { status: 429 }
        );
      }
    }

    if (await isFreeLimitReached(supabaseAdmin, user.id)) {
      return NextResponse.json({ error: FREE_LIMIT_ERROR }, { status: 403 });
    }

    const { name, category_id: categoryId } = draft.data.form;
    if (await validateExistingBusiness(name, categoryId, supabaseAdmin)) {
      return NextResponse.json({ error: EXISTING_BUSINESS_ERROR }, { status: 409 });
    }

    /**
     * PUBLISH BUSINESS
     */
    const businessId = crypto.randomUUID();

    const movedAssets = await moveDraftAssets({
      supabaseAdmin,
      draftId,
      businessId,
      draft: draft.data
    });

    const publishedBusiness = await publishBusiness({
      businessId,
      supabaseAdmin,
      userId: user.id,
      draft: {
        ...draft.data,
        ...movedAssets
      },
      isFeatured: isHiddenTestBusiness && hiddenTestPlan === "premium",
      isVisible: !isHiddenTestBusiness
    });

    /**
     * SEND PUBLICATION EMAIL
     *
     * Uma falha no email não deve impedir a publicação
     * do negócio.
     */
    if (user.email && !isHiddenTestBusiness) {
      try {
        const result = await sendBusinessPublishedEmailOnce({
          userId: user.id,
          businessId: publishedBusiness.id,
          email: user.email,
          businessName: draft.data.form.name,
          businessSlug: publishedBusiness.slug,
          plan: "free"
        });

        console.log(
          result.alreadySent
            ? "Email de publicação já tinha sido enviado."
            : "Email de publicação enviado com sucesso.",
          {
            businessId: publishedBusiness.id,
            userId: user.id
          }
        );
      } catch (emailError) {
        console.error(
          "Negócio publicado, mas falhou o email de publicação:",
          emailError
        );
      }
    }

    if (!isHiddenTestBusiness) {
      try {
        await sendNewBusinessNotificationEmailOnce({
          userId: user.id,
          businessId: publishedBusiness.id,
          businessName: draft.data.form.name,
          businessSlug: publishedBusiness.slug,
          creatorEmail: user.email,
          plan: "free"
        });
      } catch (emailError) {
        console.error(
          "Negócio publicado, mas falhou a notificação administrativa:",
          emailError
        );
      }
    }

    await finalizeBusinessDraftUploads(draftId);

    // A área de cliente pode já ter sido prefetched antes da publicação.
    // Invalidamos as páginas que passam a incluir o novo negócio para que a
    // próxima navegação não reutilize uma resposta anterior à inserção.
    revalidatePath("/area-cliente");
    revalidatePath("/", "page");
    revalidatePath("/negocios");
    revalidatePath(`/negocio/${publishedBusiness.slug}`);

    return NextResponse.json({
      businessId: publishedBusiness.id,
      businessSlug: publishedBusiness.slug,
      isVisible: !isHiddenTestBusiness
    });
  } catch (error) {
    console.error("PUBLISH ERROR:", error);

    const publicMessage =
      error instanceof Error &&
      error.message.includes("áreas de atuação ainda não está configurada")
        ? error.message
        : "Erro ao publicar negócio.";

    return NextResponse.json(
      { error: publicMessage },
      { status: 500 }
    );
  }
}
