import assert from "node:assert/strict";
import test from "node:test";

import type Stripe from "stripe";

import {
  buildInvoiceReceipt,
  getInvoiceNif,
  isValidNif,
  needsInvoiceReceipt
} from "../lib/invoicexpress/invoice-receipt";
import {
  checkInvoicing,
  issueInvoiceReceipt,
  type InvoiceProgress,
  type InvoiceXpressApi
} from "../lib/invoicexpress/issueInvoiceReceipt";

// Formato real de uma fatura da área de testes do Stripe, com dados fictícios.
const invoice = {
  id: "in_teste",
  number: "TESTE-0001",
  status: "paid",
  currency: "eur",
  amount_paid: 499,
  billing_reason: "subscription_create",
  customer: "cus_teste",
  customer_name: "Loja Teste",
  customer_email: "teste@example.com",
  customer_address: {
    line1: "Rua Teste 1",
    line2: null,
    city: "Montijo",
    postal_code: "2870-001",
    country: "PT",
    state: null
  },
  customer_tax_ids: [{ type: "eu_vat", value: "PT123456789" }],
  lines: {
    data: [
      {
        amount: 499,
        period: { start: 1798722760, end: 1801401160 },
        pricing: { price_details: { price: "price_teste" } }
      }
    ]
  }
} as unknown as Stripe.Invoice;

const build = (changes: Partial<Stripe.Invoice> = {}) =>
  buildInvoiceReceipt({
    invoice: { ...invoice, ...changes } as Stripe.Invoice,
    planLabel: "Destaque",
    issueDate: "2026-12-31"
  });

function setup(
  progress: Partial<InvoiceProgress> = {},
  overrides: Partial<InvoiceXpressApi> = {},
  document = { id: 7, status: "draft", total: 4.99, taxes: 0 }
) {
  const calls: string[] = [];
  const state: InvoiceProgress = {
    documentId: null,
    issued: false,
    emailed: false,
    ...progress
  };
  const api: InvoiceXpressApi = {
    async create() {
      calls.push("create");
      return document;
    },
    async get() {
      calls.push("get");
      return document;
    },
    async finalize() {
      calls.push("finalize");
    },
    async deleteDraft() {
      calls.push("delete");
    },
    async sendEmail() {
      calls.push("email");
    },
    ...overrides
  };
  const run = () =>
    issueInvoiceReceipt({
      api,
      request: build(),
      progress: { ...state },
      async saveProgress(changes) {
        Object.assign(state, changes);
      }
    });
  return { api, calls, state, run };
}

test("valida o dígito de controlo do NIF", () => {
  assert.equal(isValidNif("123456789"), true);
  assert.equal(isValidNif("123456780"), false);
  assert.equal(isValidNif("12345678"), false);
});

test("lê o NIF português guardado pelo Stripe", () => {
  assert.equal(
    getInvoiceNif([{ type: "eu_vat", value: "PT123456789" }]),
    "123456789"
  );
  assert.equal(getInvoiceNif([{ type: "eu_vat", value: "PT123456780" }]), null);
  assert.equal(getInvoiceNif([{ type: "eu_vat", value: "ESB12345678" }]), null);
  assert.equal(getInvoiceNif([]), null);
  assert.equal(getInvoiceNif(null), null);
});

test("só há fatura-recibo quando houve pagamento", () => {
  assert.equal(needsInvoiceReceipt(invoice), true);
  assert.equal(needsInvoiceReceipt({ status: "paid", amount_paid: 0 }), false);
  assert.equal(needsInvoiceReceipt({ status: "open", amount_paid: 0 }), false);
});

test("a fatura-recibo leva o valor pago, a isenção e os dados do cliente", () => {
  const { invoice: document, proprietary_uid } = build();

  assert.equal(proprietary_uid, "in_teste");
  assert.equal(document.date, "31/12/2026");
  assert.equal(document.tax_exemption, "M10");
  assert.equal(document.client.name, "Loja Teste");
  assert.equal(document.client.fiscal_id, "123456789");
  assert.equal(document.items[0].unit_price, "4.99");
  assert.equal(document.items[0].tax.name, "IVA0");
  assert.equal(
    document.items[0].description,
    "Plano Destaque, mensalidade (31/12/2026 a 31/01/2027)"
  );
});

test("a mudança de plano fica descrita e usa o valor realmente pago", () => {
  const { items } = build({
    billing_reason: "subscription_update",
    amount_paid: 250
  }).invoice;

  assert.match(items[0].description, /^Mudança para o Plano Destaque/);
  assert.equal(items[0].unit_price, "2.50");
});

test("recusa pagamentos noutra moeda", () => {
  assert.throws(() => build({ currency: "usd" }), /Moeda não suportada/);
});

test("emite, envia e guarda cada passo", async () => {
  const { calls, state, run } = setup();
  await run();

  assert.deepEqual(calls, ["create", "finalize", "email"]);
  assert.deepEqual(state, { documentId: 7, issued: true, emailed: true });
});

test("se o email falhar, a nova tentativa não emite outra fatura", async () => {
  let fail = true;
  const { calls, run } = setup(
    {},
    {
      async sendEmail() {
        if (fail) throw new Error("sem resposta");
      }
    }
  );
  await assert.rejects(run);
  fail = false;
  await run();

  assert.deepEqual(calls, ["create", "finalize"]);
});

test("uma resposta perdida na emissão não a repete", async () => {
  const { calls, run } = setup({ documentId: 7 }, {}, {
    id: 7,
    status: "settled",
    total: 4.99,
    taxes: 0
  });
  await run();

  assert.deepEqual(calls, ["get", "email"]);
});

test("um rascunho com IVA ou com outro total nunca é emitido", async () => {
  for (const document of [
    { id: 7, status: "draft", total: 6.14, taxes: 1.15 },
    { id: 7, status: "draft", total: 4.99, taxes: 0.93 }
  ]) {
    const { calls, run } = setup({}, {}, document);
    await assert.rejects(run, /Não foi emitido/);
    assert.deepEqual(calls, ["create"]);
  }
});

test("um documento anulado à mão não volta a ser emitido nem enviado", async () => {
  const { calls, run } = setup({ documentId: 7 }, {}, {
    id: 7,
    status: "canceled",
    total: 4.99,
    taxes: 0
  });
  await assert.rejects(run, /canceled/);
  assert.deepEqual(calls, ["get"]);
});

test("o teste da conta apaga o rascunho e nunca o emite", async () => {
  const { api, calls } = setup();
  assert.equal((await checkInvoicing(api, build())).ok, true);
  assert.deepEqual(calls, ["create", "delete"]);

  const withTax = setup({}, {}, { id: 7, status: "draft", total: 6.14, taxes: 1.15 });
  assert.equal((await checkInvoicing(withTax.api, build())).ok, false);
  assert.deepEqual(withTax.calls, ["create", "delete"]);
});
