import "server-only";

/**
 * O débito direto SEPA só pode ser oferecido depois de ativado na conta Stripe.
 * Sem a ativação, o Stripe recusa a página de pagamento, mesmo para cartão.
 */
export const isSepaDebitEnabled =
  process.env.STRIPE_SEPA_DEBIT_ENABLED === "true";

export const paymentMethodTypes: Array<"card" | "sepa_debit"> =
  isSepaDebitEnabled ? ["card", "sepa_debit"] : ["card"];

/** Dados para a fatura-recibo. Sem conversão de moeda, a cobrança é em euros. */
const invoicingOptions = {
  billing_address_collection: "required" as const,
  tax_id_collection: { enabled: true, required: "if_supported" as const },
  adaptive_pricing: { enabled: false }
};

export const subscriptionPaymentOptions = {
  ...invoicingOptions,
  payment_method_types: paymentMethodTypes,
  ...(isSepaDebitEnabled
    ? {
        custom_text: {
          submit: {
            message:
              "Com débito direto, o plano fica logo ativo e o banco confirma o pagamento nos dias seguintes."
          }
        }
      }
    : {})
};
