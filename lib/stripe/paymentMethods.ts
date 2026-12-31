import "server-only";

/**
 * O débito direto SEPA só pode ser oferecido depois de ativado na conta Stripe.
 * Sem a ativação, o Stripe recusa a página de pagamento, mesmo para cartão.
 */
export const isSepaDebitEnabled =
  process.env.STRIPE_SEPA_DEBIT_ENABLED === "true";

export const paymentMethodTypes: Array<"card" | "sepa_debit"> =
  isSepaDebitEnabled ? ["card", "sepa_debit"] : ["card"];

export const subscriptionPaymentOptions = isSepaDebitEnabled
  ? {
      payment_method_types: paymentMethodTypes,
      custom_text: {
        submit: {
          message:
            "Com débito direto, o plano fica logo ativo e o banco confirma o pagamento nos dias seguintes."
        }
      }
    }
  : { payment_method_types: paymentMethodTypes };
