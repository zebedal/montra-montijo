import { TERRA } from "@/lib/terra";
import { getSiteHost } from "@/lib/site-url";

export type SocialPost = {
  /** Também é o nome da imagem. Não mudes depois de publicada. */
  id: string;
  /** Dia de publicação em Lisboa, AAAA-MM-DD. */
  date: string;
  approved: boolean;
  /** Sem negócio, é uma publicação sobre a própria Montra. */
  business?: {
    slug: string;
    name: string;
    /** Nome da conta, sem @. Só se estiver confirmado: a conta é notificada. */
    instagram?: string;
  };
  /** Página a abrir nas publicações sem negócio, como `/perto-de-mim`. */
  link?: string;
  /**
   * Outras contas de Instagram envolvidas, sem @. Só contas oficiais e
   * confirmadas: são notificadas quando a publicação sai.
   */
  tags?: string[];
  text: string;
  image: {
    /**
     * Fotografia real do próprio negócio, posta na ficha pelo dono: o caminho
     * em `business_images.url`. Sem negócio, um JPEG de `scripts/social/imagens`.
     * As publicações de eventos usam antes a imagem de cada evento.
     */
    photo?: string;
    /** Autor e licença da fotografia, quando a licença o exige. */
    credit?: string;
    /** Captura real do site, mostrada num telemóvel: JPEG da mesma pasta. */
    screen?: string;
    /** Lado do telemóvel. Por omissão, à direita. */
    screenSide?: "left";
    /** Cartaz de agenda. Confirma cada linha na página do organizador. */
    events?: {
      day: string;
      time: string;
      title: string;
      place: string;
      /** Endereço da imagem oficial deste evento. Obrigatória. */
      image: string;
      /** Zona da imagem a mostrar, como em `background-position`. */
      position?: string;
    }[];
    /** De onde vieram os eventos. */
    source?: string;
    /** Zona da fotografia a mostrar, como em `background-position`. */
    position?: string;
    /** Logótipo da ficha: o caminho em `businesses.logo_url`. */
    logo?: string;
    /** Rua ou zona, por baixo do nome. */
    place?: string;
    headline: string;
  };
};

export type SocialNetwork = "facebook" | "instagram";

export function getPostForDate(posts: SocialPost[], date: string) {
  return posts.find((post) => post.approved && post.date === date) ?? null;
}

export function getPostImageUrl(post: SocialPost, siteUrl: string) {
  return `${siteUrl}/social/posts/${post.id}.jpg`;
}

/** Contas a identificar no Instagram, sem repetições. */
export function getInstagramTags({ business, tags = [] }: SocialPost) {
  return [...new Set([business?.instagram ?? [], tags].flat())];
}

/**
 * O Instagram não abre links no texto, por isso só o Facebook leva o link da
 * ficha. A identificação automática com @ também só existe no Instagram: no
 * Facebook, a Meta exige uma aprovação própria.
 */
export function buildCaption({
  post,
  network,
  siteUrl,
  canBeClaimed
}: {
  post: SocialPost;
  network: SocialNetwork;
  siteUrl: string;
  /** Verdadeiro enquanto a ficha for da Montra e não do dono. */
  canBeClaimed: boolean;
}) {
  const { business } = post;
  const parts = [post.text];
  const path = business ? `/negocio/${business.slug}` : (post.link ?? "/");
  const link = `${siteUrl}${path}?utm_source=${network}&utm_medium=social`;

  if (network === "facebook") {
    parts.push(
      business
        ? `Conheça este e outros negócios ${TERRA.of}: ${link}`
        : `Saiba mais: ${link}`
    );
  } else {
    const tags = getInstagramTags(post).map((name) => `@${name}`);
    if (tags.length > 0) parts.push(`${business ? "📍 " : ""}${tags.join(" ")}`);
    parts.push(
      business
        ? `Descubra outros negócios ${TERRA.of} em ${getSiteHost()}`
        : `Saiba mais em ${getSiteHost()}${post.link ?? ""}`
    );
  }

  if (business && canBeClaimed) {
    parts.push(
      `É o dono? Esta ficha foi criada pela ${TERRA.siteName}. Pode reivindicá-la grátis e passar a geri-la.`
    );
  }

  parts.push(TERRA.hashtags);

  return parts.join("\n\n");
}

/** A primeira linha chega para reconhecer uma publicação já feita. */
export function isSamePost(caption: string | undefined, publishedText?: string) {
  const firstLine = (text = "") => text.trim().split("\n")[0].trim();

  return firstLine(caption) !== "" && firstLine(caption) === firstLine(publishedText);
}
