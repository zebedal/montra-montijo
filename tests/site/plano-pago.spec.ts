import { expect, test } from "@playwright/test";
import type Stripe from "stripe";

import {
  expectEmail,
  fillBusiness,
  getBusiness,
  getEmail,
  getUnique,
  openBusinessOption,
  openSite,
  signUpAndLogIn
} from "./ajudantes";
import {
  createNotifier,
  hasStripe,
  isRenewalChange,
  payCheckout,
  stripe
} from "./stripe";

test("paga o Destaque, muda para Premium, cancela e reativa", async ({
  browser
}) => {
  test.skip(!hasStripe, "Falta o segredo STRIPE_TEST_SECRET_KEY.");

  const name = getUnique("Loja Paga");
  const email = getEmail(name);
  const owner = await openSite(browser);
  let customerId = "";

  try {
    await signUpAndLogIn(owner, email);

    await test.step("escolhe o Destaque e chega à página do Stripe", async () => {
      await owner.goto("/criar-negocio");
      await fillBusiness(owner, name);
      await owner.getByRole("button", { name: "Rever a página" }).click();
      await owner
        .getByRole("button", { name: "Continuar para escolher o plano" })
        .click();
      await owner.getByRole("button", { name: "Ativar Plano Destaque" }).click();
      await owner.waitForURL(/^https:\/\/checkout\.stripe\.com\//);
      await expect(owner.getByText(/4,99/).first()).toBeVisible();
    });

    const sessionId = owner.url().match(/cs_test_[A-Za-z0-9]+/)![0];
    const payment = await payCheckout(sessionId);
    customerId = payment.customerId;
    const deliverUntil = createNotifier(customerId);

    await test.step("paga e o negócio fica publicado com o Destaque", async () => {
      await owner.goto(payment.successUrl);
      await deliverUntil("checkout.session.completed");
      await expect(
        owner.getByText("O negócio está publicado com o Plano Destaque.")
      ).toBeVisible();
      await deliverUntil("invoice.paid");

      const business = await getBusiness(name);
      expect(business.plan).toBe("featured");
      expect(business.subscription_status).toBe("active");
      expect(business.stripe_subscription_id).toBe(payment.subscriptionId);
      await expectEmail(email, new RegExp(name));
    });

    await test.step("muda para Premium", async () => {
      await openBusinessOption(owner, name, "Gerir subscrição");
      await owner.getByRole("button", { name: "Atualizar para Premium" }).click();
      await owner
        .getByRole("button", { name: "Pagar a diferença e atualizar" })
        .click();
      await expect(owner.getByText("Plano Premium ativado.")).toBeVisible();
      await deliverUntil(
        "customer.subscription.updated",
        ({ data }) =>
          (data.object as Stripe.Subscription).items.data[0].price
            .unit_amount === 999
      );
      expect((await getBusiness(name)).plan).toBe("premium");
    });

    await test.step("cancela e mantém o plano até ao fim do período", async () => {
      await openBusinessOption(owner, name, "Gerir subscrição");
      await owner.getByRole("button", { name: "Cancelar subscrição" }).click();
      await owner.getByRole("button", { name: "Confirmar cancelamento" }).click();
      await expect(owner.getByText("A renovação foi cancelada.")).toBeVisible();
      await expect(owner.getByText("Renovação cancelada")).toBeVisible();
      await deliverUntil(
        "customer.subscription.updated",
        isRenewalChange(true)
      );

      const subscription = await stripe.subscriptions.retrieve(
        payment.subscriptionId
      );
      expect(subscription.cancel_at_period_end).toBe(true);
      const business = await getBusiness(name);
      expect(business.plan).toBe("premium");
      expect(business.cancel_at_period_end).toBe(true);
    });

    await test.step("arrepende-se e reativa", async () => {
      await openBusinessOption(owner, name, "Gerir subscrição");
      await owner.getByRole("button", { name: "Reativar subscrição" }).click();
      await expect(
        owner.getByText("A renovação automática foi reativada.")
      ).toBeVisible();
      await deliverUntil(
        "customer.subscription.updated",
        isRenewalChange(false)
      );
      expect((await getBusiness(name)).cancel_at_period_end).toBe(false);
    });

    await test.step("a subscrição acaba e a página volta ao Gratuito", async () => {
      await stripe.subscriptions.cancel(payment.subscriptionId);
      await deliverUntil("customer.subscription.deleted");
      const business = await getBusiness(name);
      expect(business.plan).toBe("free");
      expect(business.is_visible).toBe(true);
      await owner.goto(`/negocio/${business.slug}`);
      await expect(
        owner.getByRole("heading", { name, level: 1 })
      ).toBeVisible();
    });
  } finally {
    // Apagar o cliente termina também a subscrição, mesmo se o teste falhar.
    if (customerId) await stripe.customers.del(customerId);
  }
});
