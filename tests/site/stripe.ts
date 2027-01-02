import Stripe from "stripe";

import { getStripeKey, SITE, STRIPE_WEBHOOK_SECRET } from "./ambiente";

const key = getStripeKey();
export const stripe = new Stripe(key || "sem_chave");
export const hasStripe = Boolean(key);

/**
 * Paga a página de pagamento aberta com o cartão de teste. O formulário do
 * Stripe tem proteção contra robôs, por isso o pagamento segue pelo caminho que
 * a ferramenta oficial do Stripe (`stripe trigger`) usa em modo de teste. O
 * resto é verdadeiro: a sessão, a subscrição e a fatura.
 */
export async function payCheckout(sessionId: string) {
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.livemode) throw new Error("Este pagamento não é de teste.");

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
  await stripe.rawRequest("POST", `/v1/payment_pages/${sessionId}/confirm`, {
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
 * Espera até ter entregado o aviso pedido.
 */
export function createNotifier(customerId: string) {
  const since = Math.floor(Date.now() / 1000) - 120;
  const delivered: Stripe.Event[] = [];

  return async function deliverUntil(
    type: Stripe.Event.Type,
    matches: (event: Stripe.Event) => boolean = () => true
  ) {
    const deadline = Date.now() + 45_000;

    while (Date.now() < deadline) {
      const { data } = await stripe.events.list({
        created: { gte: since },
        limit: 100
      });
      const events = data
        .filter(({ id, data: { object } }) => {
          const { customer } = object as { customer?: unknown };
          return (
            customer === customerId &&
            !delivered.some((event) => event.id === id)
          );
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
        delivered.push(event);
      }

      if (delivered.some((event) => event.type === type && matches(event))) {
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    throw new Error(`O Stripe não mandou o aviso ${type}.`);
  };
}

/** O aviso de que a renovação passou a estar, ou deixou de estar, cancelada. */
export function isRenewalChange(cancelled: boolean) {
  return ({ data }: Stripe.Event) =>
    (data.object as Stripe.Subscription).cancel_at_period_end === cancelled &&
    data.previous_attributes !== undefined &&
    "cancel_at_period_end" in data.previous_attributes;
}
