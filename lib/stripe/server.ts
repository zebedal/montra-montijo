import Stripe from "stripe";

/**
 * O Stripe recusa-se a arrancar sem chave, o que deitava abaixo também apagar
 * negócios gratuitos. Sem chave, só falham os pedidos ao Stripe.
 */
export const stripe = new Stripe(
  process.env.STRIPE_SECRET_KEY || "chave_por_configurar",
  {
    apiVersion: "2026-06-24.dahlia",
    // O cliente por omissão espera por um evento que a Cloudflare não emite e
    // deixa todos os pedidos pendurados.
    httpClient: Stripe.createFetchHttpClient()
  }
);
