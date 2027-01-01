import { NextRequest, NextResponse } from "next/server";

import { getLisbonDate } from "@/lib/lisbon-date";
import { getSiteUrl } from "@/lib/site-url";
import {
  checkMetaConnection,
  getMontraPage,
  publishToFacebook,
  publishToInstagram
} from "@/lib/social/meta";
import {
  buildCaption,
  getInstagramTags,
  getPostForDate,
  getPostImageUrl,
  type SocialNetwork
} from "@/lib/social/post";
import { SOCIAL_POSTS } from "@/lib/social/posts";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const maxDuration = 60;

/**
 * Corre duas vezes no fim da tarde. A segunda só publica o que falhou na
 * primeira, porque cada rede é verificada antes de publicar.
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;

  if (
    !cronSecret ||
    request.headers.get("authorization") !== `Bearer ${cronSecret}`
  ) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const post = getPostForDate(SOCIAL_POSTS, getLisbonDate());

  const token = process.env.META_ACCESS_TOKEN;

  if (!token) {
    return NextResponse.json({ skipped: "A ligação à Meta não está configurada." });
  }

  // Nos dias sem publicação, confirma que a ligação continua boa.
  if (!post) {
    try {
      await checkMetaConnection(token);
      console.log("Ligação à Meta confirmada.");

      return NextResponse.json({ skipped: "Sem publicação aprovada para hoje." });
    } catch (error) {
      console.error("A ligação à Meta falhou:", error);

      return NextResponse.json({ error: "A ligação à Meta falhou." }, { status: 500 });
    }
  }

  let canBeClaimed = false;

  if (post.business) {
    if (!post.image.photo) {
      return NextResponse.json({ skipped: "Falta a fotografia do negócio." });
    }

    const { data, error } = await supabaseAdmin
      .from("businesses")
      .select("user_id, business_images!inner(url)")
      .eq("slug", post.business.slug)
      .eq("business_images.url", post.image.photo)
      .eq("is_visible", true)
      .maybeSingle();

    if (error) {
      console.error("Erro ao confirmar o negócio da publicação:", error);

      return NextResponse.json(
        { error: "Não foi possível confirmar o negócio." },
        { status: 500 }
      );
    }

    // Quem saiu, foi escondido ou apagou a fotografia da ficha não é publicado.
    if (!data) {
      return NextResponse.json({
        skipped: "O negócio ou a fotografia já não estão na ficha."
      });
    }

    canBeClaimed = data.user_id === process.env.ADMIN_USER_ID;
  }

  const siteUrl = getSiteUrl();
  const imageUrl = getPostImageUrl(post, siteUrl);
  const networks = {
    facebook: publishToFacebook,
    instagram: publishToInstagram
  } satisfies Record<SocialNetwork, unknown>;
  const result: Partial<Record<SocialNetwork, string>> = {};
  let failed = false;

  try {
    const page = await getMontraPage(token);

    for (const network of ["facebook", "instagram"] as const) {
      try {
        const published = await networks[network](page, {
          caption: buildCaption({ post, network, siteUrl, canBeClaimed }),
          imageUrl,
          tags: getInstagramTags(post)
        });
        result[network] = published ? "publicado" : "já estava publicado";
      } catch (error) {
        failed = true;
        result[network] = "falhou";
        console.error(`Erro ao publicar no ${network}:`, post.id, error);
      }
    }
  } catch (error) {
    failed = true;
    console.error("Erro ao aceder à página da Montra:", error);
  }

  console.log("Publicação nas redes sociais:", post.id, result);

  return NextResponse.json({ post: post.id, ...result }, { status: failed ? 500 : 200 });
}
