import { isSamePost } from "@/lib/social/post";

const GRAPH_URL = "https://graph.facebook.com/v27.0";
const RECENT_POSTS = 10;

type Page = {
  id: string;
  access_token: string;
  instagram_business_account?: { id: string };
};

async function graph<T>(
  path: string,
  token: string,
  params: Record<string, string>,
  method: "GET" | "POST" = "GET"
): Promise<T> {
  const query = new URLSearchParams(params);
  const response = await fetch(
    `${GRAPH_URL}/${path}${method === "GET" ? `?${query}` : ""}`,
    {
      method,
      headers: { Authorization: `Bearer ${token}` },
      body: method === "POST" ? query : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000)
    }
  );
  const body = await response.json().catch(() => null);

  if (!response.ok || !body || body.error) {
    throw new Error(
      `Meta (${response.status}): ${body?.error?.message ?? "resposta inválida"}`
    );
  }

  return body as T;
}

/** O token só deve ter acesso à página da Montra. */
export async function getMontraPage(token: string) {
  const { data } = await graph<{ data: Page[] }>("me/accounts", token, {
    fields: "id,access_token,instagram_business_account"
  });

  if (data.length !== 1) {
    throw new Error(
      `O token da Meta dá acesso a ${data.length} páginas; devia ser só a da Montra.`
    );
  }

  return data[0];
}

const PERMISSIONS = [
  "pages_show_list",
  "pages_read_engagement",
  "pages_manage_posts",
  "instagram_basic",
  "instagram_content_publish"
];

/** Confirma que o token serve para publicar nas duas redes, sem publicar nada. */
export async function checkMetaConnection(token: string) {
  const { data } = await graph<{
    data: { is_valid: boolean; expires_at?: number; scopes?: string[] };
  }>("debug_token", token, { input_token: token });
  const missing = PERMISSIONS.filter(
    (permission) => !data.scopes?.includes(permission)
  );

  if (!data.is_valid || missing.length > 0) {
    throw new Error(
      data.is_valid
        ? `Faltam permissões ao token da Meta: ${missing.join(", ")}.`
        : "O token da Meta já não é válido."
    );
  }

  const page = await getMontraPage(token);
  const account = page.instagram_business_account?.id;

  if (!account) {
    throw new Error("A página não tem uma conta profissional de Instagram ligada.");
  }

  // As mesmas leituras que antecedem cada publicação.
  await graph(`${page.id}/published_posts`, page.access_token, { limit: "1" });
  await graph(`${account}/media`, page.access_token, { limit: "1" });

  return {
    expires: data.expires_at
      ? new Date(data.expires_at * 1000).toISOString().slice(0, 10)
      : "nunca"
  };
}

type Publication = { caption: string; imageUrl: string };

/** Devolve `false` se a publicação já lá estava. */
export async function publishToFacebook(
  page: Page,
  { caption, imageUrl }: Publication
) {
  const { data } = await graph<{ data: { message?: string }[] }>(
    `${page.id}/published_posts`,
    page.access_token,
    { fields: "message", limit: String(RECENT_POSTS) }
  );

  if (data.some(({ message }) => isSamePost(caption, message))) return false;

  await graph(
    `${page.id}/photos`,
    page.access_token,
    { url: imageUrl, caption },
    "POST"
  );

  return true;
}

/** Devolve `false` se a publicação já lá estava. */
export async function publishToInstagram(
  page: Page,
  { caption, imageUrl }: Publication
) {
  const account = page.instagram_business_account?.id;

  if (!account) {
    throw new Error("A página não tem uma conta profissional de Instagram ligada.");
  }

  const token = page.access_token;
  const { data } = await graph<{ data: { caption?: string }[] }>(
    `${account}/media`,
    token,
    { fields: "caption", limit: String(RECENT_POSTS) }
  );

  if (data.some((media) => isSamePost(caption, media.caption))) return false;

  const container = await graph<{ id: string }>(
    `${account}/media`,
    token,
    { image_url: imageUrl, caption },
    "POST"
  );

  // A Meta vai buscar a imagem e só depois deixa publicar.
  for (let attempt = 0; ; attempt++) {
    const { status_code: status } = await graph<{ status_code: string }>(
      container.id,
      token,
      { fields: "status_code" }
    );

    if (status === "FINISHED") break;

    if (status !== "IN_PROGRESS" || attempt >= 8) {
      throw new Error(`O Instagram não preparou a imagem (${status}).`);
    }

    await new Promise((resolve) => setTimeout(resolve, 3_000));
  }

  await graph(
    `${account}/media_publish`,
    token,
    { creation_id: container.id },
    "POST"
  );

  return true;
}
