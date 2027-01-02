/*
 * As ligações do site durante os testes no browser. Tudo aponta para este
 * computador; só o Stripe é verdadeiro, e sempre em modo de teste.
 */
export const SITE = "http://localhost:3100";
export const CORREIO = "http://localhost:3199";
export const MAILPIT = "http://127.0.0.1:54324";
export const SUPABASE_URL = "http://127.0.0.1:54321";
export const BASE_DE_DADOS =
  "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
export const SUPABASE_CLI = "supabase@3.8.0";

/** A conta da Montra, criada pelo `preparar.ts`. */
export const MONTRA = {
  id: "00000000-0000-4000-8000-00000000000a",
  email: "montra@example.com",
  password: "Teste-1234"
};

/* Chaves públicas que a Supabase usa em todas as instalações locais. */
export const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";
export const SUPABASE_SERVICE_ROLE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";

export const STRIPE_WEBHOOK_SECRET = "whsec_testes_no_browser";

/** A chave do Stripe, ou `null`. Uma chave verdadeira para logo os testes. */
export function getStripeKey() {
  const key = process.env.STRIPE_TEST_SECRET_KEY?.trim();
  if (!key) return null;
  if (!/^(sk|rk)_test_/.test(key)) {
    throw new Error(
      "STRIPE_TEST_SECRET_KEY não é uma chave de teste. Os testes não correm com o Stripe verdadeiro."
    );
  }
  return key;
}

/**
 * Indica todas as variáveis, mesmo as vazias: assim um `.env` com dados de
 * produção não entra nos testes.
 */
export function getSiteEnv(prices: { featured: string; premium: string }) {
  return {
    NEXT_PUBLIC_SUPABASE_URL: SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY,
    NEXT_PUBLIC_APP_URL: SITE,
    NEXT_PUBLIC_CONTACT_EMAIL: MONTRA.email,
    NEXT_PUBLIC_GA_MEASUREMENT_ID: "",
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: "",
    ADMIN_USER_ID: MONTRA.id,
    CRON_SECRET: "cron-de-teste",
    REPORT_UNSUBSCRIBE_SECRET: "cancelar-de-teste",
    RESEND_API_KEY: "re_teste",
    RESEND_BASE_URL: CORREIO,
    STRIPE_SECRET_KEY: getStripeKey() ?? "",
    STRIPE_WEBHOOK_SECRET,
    STRIPE_PRICE_DESTAQUE: prices.featured,
    STRIPE_PRICE_PREMIUM_CAMPAIGNS: prices.premium,
    STRIPE_SEPA_DEBIT_ENABLED: "",
    INVOICEXPRESS_ENABLED: "",
    INVOICEXPRESS_ACCOUNT: "",
    INVOICEXPRESS_API_KEY: "",
    META_ACCESS_TOKEN: "",
    DATABASE_URL: "",
    DIRECT_URL: ""
  };
}
