import { NextRequest, NextResponse } from "next/server";

import {
  APPROVED_INVITATION_SLUGS,
  isApprovedInvitationDate
} from "@/lib/approved-listing-invitations";
import { sendBusinessListingInvitationEmailOnce } from "@/lib/resend/sendBusinessListingInvitationEmailOnce";
import { supabaseAdmin } from "@/lib/supabase/admin";

type Business = {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  email: string | null;
};

function isAuthorized(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;

  return Boolean(
    cronSecret && request.headers.get("authorization") === `Bearer ${cronSecret}`
  );
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  if (!isApprovedInvitationDate(new Date())) {
    return NextResponse.json({ skipped: "Fora do dia aprovado." });
  }

  const adminUserId = process.env.ADMIN_USER_ID;

  if (!adminUserId) {
    return NextResponse.json(
      { error: "A administração não está configurada." },
      { status: 500 }
    );
  }

  // Uma ficha já reivindicada muda de dono e deixa de aparecer aqui.
  const { data, error } = await supabaseAdmin
    .from("businesses")
    .select("id, user_id, name, slug, email")
    .in("slug", APPROVED_INVITATION_SLUGS)
    .eq("user_id", adminUserId)
    .eq("is_visible", true);

  if (error) {
    console.error("Erro ao obter as fichas a convidar:", error);

    return NextResponse.json(
      { error: "Não foi possível obter as fichas." },
      { status: 500 }
    );
  }

  const sent: string[] = [];
  const alreadySent: string[] = [];
  const failed: string[] = [];

  // Um de cada vez, para não passar o limite de pedidos do Resend.
  for (const business of (data ?? []) as Business[]) {
    const email = business.email?.trim();

    if (!email) {
      failed.push(business.slug);
      continue;
    }

    try {
      const result = await sendBusinessListingInvitationEmailOnce({
        userId: business.user_id,
        businessId: business.id,
        email,
        businessName: business.name,
        businessSlug: business.slug
      });

      (result.sent ? sent : alreadySent).push(business.slug);
    } catch (sendError) {
      console.error("Erro ao enviar convite:", {
        slug: business.slug,
        sendError
      });
      failed.push(business.slug);
    }
  }

  const result = { sent, alreadySent, failed };
  console.log("Convites aprovados:", result);

  return NextResponse.json(result, { status: failed.length > 0 ? 500 : 200 });
}
