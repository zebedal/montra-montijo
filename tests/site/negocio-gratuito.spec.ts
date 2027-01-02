import { expect, test } from "@playwright/test";

import { SUPABASE_URL } from "./ambiente";
import {
  createAccountClient,
  database,
  expectEmail,
  fillBusiness,
  getBusiness,
  getConfirmationLink,
  getEmail,
  getUnique,
  openBusinessOption,
  openSite,
  PASSWORD
} from "./ajudantes";

const LOGO = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

test("cria conta e negócio, recebe um pedido, edita e apaga", async ({
  browser
}) => {
  const name = getUnique("Loja de Teste");
  const email = getEmail(name);
  const owner = await openSite(browser);

  await test.step("preenche o formulário sem conta", async () => {
    await owner.goto("/criar-negocio");
    await fillBusiness(owner, name);
    await owner.getByRole("button", { name: "Rever a página" }).click();
    await owner
      .getByRole("button", { name: "Continuar para escolher o plano" })
      .click();
    await owner.getByRole("button", { name: "Entrar ou criar conta" }).click();
  });

  await test.step("cria a conta e confirma o email", async () => {
    await owner.getByRole("button", { name: "Criar conta" }).click();
    await owner.getByPlaceholder("Email").fill(email);
    await owner.getByPlaceholder("Palavra-passe", { exact: true }).fill(PASSWORD);
    await owner.getByPlaceholder("Confirmar palavra-passe").fill(PASSWORD);
    await owner.locator("form").getByRole("button", { name: "Criar conta" }).click();
    await expect(
      owner.getByRole("heading", { name: "Verifique o seu email" })
    ).toBeVisible();
    await owner.goto(await getConfirmationLink(email));
    await expectEmail(email, /./);
  });

  await test.step("recupera o que preencheu, junta o logótipo e publica", async () => {
    await expect(
      owner.getByText("Recuperámos os dados que já tinha preenchido.")
    ).toBeVisible();
    await owner.getByRole("button", { name: "Voltar", exact: true }).click();
    await owner
      .locator("#fotografias input[type=file]")
      .first()
      .setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: LOGO });
    await expect(owner.getByAltText("Pré-visualização do logótipo")).toBeVisible();
    await owner.getByRole("button", { name: "Rever a página" }).click();
    await owner
      .getByRole("button", { name: "Continuar para escolher o plano" })
      .click();
    await owner.getByRole("button", { name: "Publicar gratuitamente" }).click();
    await expect(
      owner.getByRole("heading", {
        name: "A página do seu negócio já está criada"
      })
    ).toBeVisible();
  });

  const business = await getBusiness(name);
  const page = `/negocio/${business.slug}`;

  await test.step("fica guardado, com o logótipo no sítio certo", async () => {
    expect(business.plan).toBe("free");
    expect(business.is_visible).toBe(true);
    expect(business.logo_url).toContain(`businesses/${business.id}/logo/`);
    const logo = await fetch(
      `${SUPABASE_URL}/storage/v1/object/public/business-media/${business.logo_url}`
    );
    expect(logo.status).toBe(200);
    await expectEmail(email, new RegExp(name));
    await expectEmail("montra@example.com", new RegExp(name));
  });

  await test.step("um visitante encontra-o e pede um orçamento", async () => {
    const visitor = await openSite(browser);
    await visitor.goto(`/search?q=${encodeURIComponent(name)}`);
    await visitor.getByRole("link", { name: new RegExp(name) }).first().click();
    await expect(visitor).toHaveURL(new RegExp(page));
    await expect(visitor.getByRole("heading", { name, level: 1 })).toBeVisible();

    await visitor
      .locator("#pedir-orcamento")
      .getByRole("button", { name: "Pedir orçamento" })
      .click();
    const form = visitor.getByRole("dialog");
    await form.getByLabel("Nome", { exact: true }).fill("Cliente de Teste");
    await form.getByLabel("Email").fill(`cliente-${email}`);
    await form
      .getByLabel("O que precisa?")
      .fill("Preciso de um orçamento para experimentar o site.");
    await form.getByLabel("Localidade").fill("Centro");
    await form.getByRole("checkbox").click();
    await form.getByRole("button", { name: "Enviar pedido" }).click();
    await expect(visitor.getByText("Pedido enviado")).toBeVisible();
    await expectEmail(`cliente-${email}`, /./);
  });

  await test.step("outra conta não muda o negócio nem vê o pedido", async () => {
    const other = await createAccountClient(`outra-${email}`);
    const change = await other
      .from("businesses")
      .update({ description: "Mudado por quem não é o dono." })
      .eq("id", business.id)
      .select("id");
    expect(change.data).toEqual([]);
    const requests = await other.from("business_quote_requests").select("id");
    expect(requests.data).toEqual([]);
    const subscription = await other
      .from("businesses")
      .select("stripe_subscription_id");
    expect(subscription.error?.code).toBe("42501");
  });

  await test.step("o dono vê o pedido", async () => {
    await owner.goto("/area-cliente/pedidos-orcamento");
    await expect(owner.getByText("Pedido de Cliente de Teste")).toBeVisible();
    await expect(
      owner.getByText("Preciso de um orçamento para experimentar o site.")
    ).toBeVisible();
  });

  await test.step("edita a descrição e a página muda", async () => {
    await openBusinessOption(owner, name, "Editar negócio");
    await owner
      .getByPlaceholder("Descrição *")
      .fill("Descrição mudada pelo dono durante o teste do site.");
    await owner.getByRole("button", { name: "Guardar alterações" }).click();
    await expect(
      owner.getByText("Negócio atualizado com sucesso.")
    ).toBeVisible();
    const visitor = await openSite(browser);
    await visitor.goto(page);
    await expect(
      visitor.getByText("Descrição mudada pelo dono").first()
    ).toBeVisible();
  });

  await test.step("apaga o negócio e a página desaparece", async () => {
    await openBusinessOption(owner, name, "Apagar negócio");
    await owner.getByRole("button", { name: "Apagar definitivamente" }).click();
    await expect(owner.getByText("Ainda não há negócios na sua conta")).toBeVisible();
    const { count } = await database
      .from("businesses")
      .select("id", { count: "exact", head: true })
      .eq("id", business.id);
    expect(count).toBe(0);
    const visitor = await openSite(browser);
    await visitor.goto(page);
    await expect(visitor).toHaveTitle(/Negócio não encontrado/);
    await expect(visitor.getByText(name)).toHaveCount(0);
  });
});
