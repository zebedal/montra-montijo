import assert from "node:assert/strict";
import test from "node:test";

import type Stripe from "stripe";

import {
  buildPaymentReceivedEmail,
  shouldNotifyPayment
} from "../lib/emails/payment-received";

const invoice = {
  id: "in_teste",
  number: "TESTE-0001",
  status: "paid",
  created: 1798722760,
  amount_paid: 499,
  billing_reason: "subscription_create",
  customer_name: "Loja <b>Teste</b>",
  customer_email: "teste@example.com",
  customer_address: {
    line1: "Rua Teste 1",
    line2: null,
    city: "Montijo",
    postal_code: "2870-001"
  },
  customer_tax_ids: [{ type: "eu_vat", value: "PT123456789" }],
  status_transitions: { paid_at: 1798722760 }
} as unknown as Stripe.Invoice;

const renewal = {
  ...invoice,
  billing_reason: "subscription_cycle"
} as Stripe.Invoice;

const build = (invoicingEnabled: boolean) =>
  buildPaymentReceivedEmail({ invoice, planLabel: "Destaque", invoicingEnabled });

test("com a emissão desligada, todos os pagamentos avisam", () => {
  assert.equal(shouldNotifyPayment(invoice, false), true);
  assert.equal(shouldNotifyPayment(renewal, false), true);
});

test("com a emissão ligada, as renovações não avisam", () => {
  assert.equal(shouldNotifyPayment(invoice, true), true);
  assert.equal(shouldNotifyPayment(renewal, true), false);
});

test("uma mensalidade sem pagamento não avisa", () => {
  assert.equal(
    shouldNotifyPayment({ ...invoice, amount_paid: 0 } as Stripe.Invoice, false),
    false
  );
});

test("o aviso leva os dados da fatura, sem HTML por escapar", () => {
  const email = build(false);

  assert.match(email.html, /Loja &lt;b&gt;Teste/);
  assert.match(email.subject, /falta a fatura/);
  for (const value of [
    "4,99 €",
    "123456789",
    "Rua Teste 1, 2870-001, Montijo",
    "31/12/2026",
    "58190"
  ]) {
    assert.ok(email.text.includes(value), value);
  }
});

test("com a emissão ligada, o aviso não pede uma fatura à mão", () => {
  const email = build(true);

  assert.doesNotMatch(email.subject, /falta a fatura/);
  assert.doesNotMatch(email.text, /Portal das Finanças/);
});
