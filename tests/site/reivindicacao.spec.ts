import { expect, test } from "@playwright/test";

import { MONTRA, SITE } from "./ambiente";
import {
  createAccount,
  database,
  expectEmail,
  getBusiness,
  getEmail,
  getUnique,
  logIn,
  openSite
} from "./ajudantes";

test("reivindica uma ficha da Montra e fica com ela", async ({ browser }) => {
  const name = getUnique("Ficha da Montra");
  const email = getEmail(name);
  const slug = name.toLowerCase().replaceAll(" ", "-");
  const { data: category } = await database
    .from("categories")
    .select("id")
    .single();
  const { error } = await database.from("businesses").insert({
    user_id: MONTRA.id,
    category_id: category!.id,
    name,
    slug,
    description: "Uma ficha inventada, criada pela Montra para o teste.",
    phone: "912345678"
  });
  if (error) throw error;
  await createAccount(email);

  const claimant = await openSite(browser);

  await test.step("pede a ficha e entra na conta a meio", async () => {
    await claimant.goto(`/negocio/${slug}`);
    await claimant
      .getByRole("button", { name: "Reivindicar negócio" })
      .first()
      .click();
    await claimant.getByRole("link", { name: "Entrar ou criar conta" }).click();
    await claimant.waitForURL(/\/login/);
    await logIn(claimant, email);

    const form = claimant.getByRole("dialog");
    await form.getByLabel("Nome completo").fill("Dona de Teste");
    await form.getByRole("combobox").click();
    await claimant
      .getByRole("option", { name: "Sou proprietário do negócio" })
      .click();
    await form.getByLabel("Telefone").fill("912345678");
    await form.getByLabel("Informação adicional").fill("Pedido feito no teste.");
    await form.getByRole("button", { name: "Enviar pedido" }).click();
    await expect(
      claimant.getByRole("heading", { name: "Pedido enviado" })
    ).toBeVisible();
    await expectEmail(MONTRA.email, new RegExp(name));
  });

  await test.step("a Montra aprova o pedido", async () => {
    const montra = await openSite(browser);
    await montra.goto("/login");
    await logIn(montra, MONTRA.email);
    await expect(montra).toHaveURL(`${SITE}/area-cliente`);
    await montra.goto("/admin/reivindicacoes");
    await montra
      .locator("[data-slot=card]")
      .filter({ hasText: name })
      .getByRole("button", { name: "Aprovar e transferir" })
      .click();
    await montra
      .getByRole("alertdialog")
      .getByRole("button", { name: /Aprovar|Confirmar/ })
      .click();
    await expect
      .poll(async () => (await getBusiness(name)).user_id)
      .not.toBe(MONTRA.id);
  });

  await test.step("a ficha aparece na conta, com o mês de Destaque", async () => {
    const business = await getBusiness(name);
    expect(business.plan).toBe("featured");
    expect(business.subscription_status).toBe("free_month");
    await claimant.goto("/area-cliente");
    await expect(claimant.getByRole("heading", { name })).toBeVisible();
    await expect(claimant.getByText(/Destaque grátis até/)).toBeVisible();
    await expectEmail(email, new RegExp(name));
  });
});
