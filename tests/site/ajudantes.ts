import { expect, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import {
  CORREIO,
  MAILPIT,
  MONTRA,
  SITE,
  SUPABASE_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_URL
} from "./ambiente";

export const PASSWORD = MONTRA.password;
export const database = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

export type Email = { to: string | string[]; subject: string; html: string };

/** Nomes diferentes em cada teste, para se poderem repetir. */
export function getUnique(prefix: string) {
  return `${prefix} ${crypto.randomUUID().slice(0, 8)}`;
}

export function getEmail(name: string) {
  return `${name.toLowerCase().replaceAll(" ", "-")}@example.com`;
}

/** Abre o site num browser novo, que só chega a este computador e ao Stripe. */
export async function openSite(browser: Browser) {
  const context = await browser.newContext();
  await context.route(
    (url) =>
      !["localhost", "127.0.0.1"].includes(url.hostname) &&
      !/(^|\.)stripe\.(com|network)$|(^|\.)stripecdn\.com$/.test(url.hostname),
    (route) => route.abort()
  );
  return context.newPage();
}

/** Os emails que o site mandou para este endereço. */
export async function getEmails(address: string): Promise<Email[]> {
  const emails = (await (await fetch(CORREIO)).json()) as Email[];
  return emails.filter(({ to }) => [to].flat().includes(address));
}

export async function expectEmail(address: string, subject: RegExp) {
  await expect
    .poll(async () => (await getEmails(address)).map((email) => email.subject))
    .toContainEqual(expect.stringMatching(subject));
}

/** O link do email de confirmação, que é o Supabase a enviar. */
export async function getConfirmationLink(address: string) {
  let link = "";
  await expect(async () => {
    const query = encodeURIComponent(`to:${address}`);
    const found = await fetch(`${MAILPIT}/api/v1/search?query=${query}`);
    const { messages } = (await found.json()) as { messages: { ID: string }[] };
    expect(messages).toHaveLength(1);
    const message = await fetch(`${MAILPIT}/api/v1/message/${messages[0].ID}`);
    const { HTML } = (await message.json()) as { HTML: string };
    link = HTML.match(/href="([^"]*token_hash=[^"]*)"/)![1].replaceAll(
      "&amp;",
      "&"
    );
  }).toPass({ timeout: 15_000 });
  return link;
}

/** Cria uma conta já confirmada, sem passar pelo site. */
export async function createAccount(email: string) {
  const { error } = await database.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true
  });
  if (error) throw error;
}

/** Acesso direto à base de dados com a sessão de uma conta nova. */
export async function createAccountClient(email: string) {
  await createAccount(email);
  const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false }
  });
  const { error } = await client.auth.signInWithPassword({
    email,
    password: PASSWORD
  });
  if (error) throw error;
  return client;
}

/** Cria uma conta já confirmada e entra com ela na página de login. */
export async function signUpAndLogIn(page: Page, email: string) {
  await createAccount(email);
  await page.goto("/login");
  await logIn(page, email);
  await expect(page).toHaveURL(`${SITE}/area-cliente`);
}

/** Preenche a página de login, já aberta. */
export async function logIn(page: Page, email: string) {
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Palavra-passe").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}

/** Preenche o formulário de criação até ao botão de escolher o plano. */
export async function fillBusiness(page: Page, name: string) {
  await page.locator("#sector").click();
  await page.getByRole("option", { name: "Setor de teste" }).click();
  await page.getByLabel("Categoria do negócio").click();
  await page.getByRole("option", { name: "Categoria de teste" }).click();
  await page.getByPlaceholder("Nome do negócio *").fill(name);
  // Pode sugerir os negócios de outros testes, que têm nomes parecidos.
  await expect(
    page.getByText(
      /Não encontrámos um negócio semelhante|Encontrámos possíveis correspondências/
    )
  ).toBeVisible();
  await page.getByText("Especialidade de teste").click();
  await page
    .getByPlaceholder("Descrição *")
    .fill("Um negócio inventado para experimentar o site de ponta a ponta.");
  await page.getByPlaceholder("Telefone *").fill("912345678");
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByText("Passo 2 de 4").first()).toBeVisible();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByText("Passo 3 de 4").first()).toBeVisible();
}

export async function getBusiness(name: string) {
  const { data, error } = await database
    .from("businesses")
    .select("*")
    .eq("name", name)
    .single();
  if (error) throw error;
  return data;
}

/** Abre uma opção do menu do negócio, na área de cliente. */
export async function openBusinessOption(
  page: Page,
  name: string,
  option: string
) {
  await page.goto("/area-cliente");
  await page.getByRole("button", { name: `Mais opções para ${name}` }).click();
  await page.getByRole("menuitem", { name: option }).click();
}
