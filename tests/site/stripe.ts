import Stripe from "stripe";

import { getStripeKey, SITE, STRIPE_WEBHOOK_SECRET } from "./ambiente";

const key = getStripeKey();
export const stripe = new Stripe(key || "sem_chave");
export const hasStripe = Boolean(key);

type PaymentPage = { id: string };

/**
 * Paga a página de pagamento aberta com o cartão de teste. O formulário do
 * Stripe tem proteção contra robôs, por isso o pagamento segue pelo caminho que
 * a ferramenta oficial do Stripe (`stripe trigger`) usa em modo de teste. O
 * resto é verdadeiro: a sessão, a subscrição e a fatura.
 */
export async function payCheckout(sessionId: string) {
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.livemode) throw new Error("Este pagamento não é de teste.");

  const page = (await stripe.rawRequest(
    "GET",
    `/v1/payment_pages/${sessionId}`
  )) as unknown as PaymentPage;
  const method = await stripe.paymentMethods.create({
    type: "card",
    card: { token: "tok_visa" },
    billing_details: {
      name: "Cliente de Teste",
      email: session.customer_email ?? undefined,
      address: {
        line1: "Rua de Teste 1",
        postal_code: "2870-100",
        city: "Montijo",
        country: "PT"
      }
    }
  });
  await stripe.rawRequest("POST", `/v1/payment_pages/${page.id}/confirm`, {
    payment_method: method.id,
    expected_amount: session.amount_total ?? 0
  });

  const paid = await stripe.checkout.sessions.retrieve(sessionId);
  return {
    successUrl: paid.success_url!.replace("{CHECKOUT_SESSION_ID}", sessionId),
    subscriptionId: paid.subscription as string,
    customerId: paid.customer as string
  };
}

/**
 * Entrega ao site os avisos verdadeiros do Stripe sobre este cliente, assinados
 * como o Stripe faz. O Stripe não consegue chegar a este computador sozinho.
 * Espera até aparecer o aviso pedido.
 */
export function createNotifier(customerId: string) {
  const since = Math.floor(Date.now() / 1000) - 120;
  const delivered = new Set<string>();

  return async function deliverUntil(type: string) {
    const deadline = Date.now() + 45_000;

    while (Date.now() < deadline) {
      const { data } = await stripe.events.list({
        created: { gte: since },
        limit: 100
      });
      const events = data
        .filter(({ id, data: { object } }) => {
          const { customer } = object as { customer?: unknown };
          return !delivered.has(id) && customer === customerId;
        })
        .sort((a, b) => a.created - b.created);

      for (const event of events) {
        const payload = JSON.stringify(event);
        const response = await fetch(`${SITE}/api/stripe/webhook`, {
          method: "POST",
          headers: {
            "stripe-signature": stripe.webhooks.generateTestHeaderString({
              payload,
              secret: STRIPE_WEBHOOK_SECRET
            })
          },
          body: payload
        });
        if (!response.ok) {
          throw new Error(
            `O site recusou ${event.type}: ${response.status} ${await response.text()}`
          );
        }
        delivered.add(event.id);
      }

      if (events.some((event) => event.type === type)) return;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    throw new Error(`O Stripe não mandou o aviso ${type}.`);
  };
}
