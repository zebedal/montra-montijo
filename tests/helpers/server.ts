import Module, { createRequire } from "node:module";

import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";

import { FakeDatabase } from "./database";

/*
 * Corre as rotas verdadeiras com uma base de dados em memória. Nada sai do
 * computador: os pedidos ao Supabase e ao Resend são respondidos aqui, e
 * qualquer outro endereço dá erro.
 */
const SUPABASE_URL = "https://testes.supabase.invalid";
const WEBHOOK_SECRET = "whsec_testes";

export const ADMIN_ID = "00000000-0000-4000-8000-00000000000a";
export const FEATURED_PRICE = "price_destaque";
export const PREMIUM_PRICE = "price_premium";

Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
  STRIPE_SECRET_KEY: "sk_test_inventada",
  STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
  STRIPE_PRICE_DESTAQUE: FEATURED_PRICE,
  STRIPE_PRICE_PREMIUM_CAMPAIGNS: PREMIUM_PRICE,
  RESEND_API_KEY: "re_inventada",
  ADMIN_USER_ID: ADMIN_ID,
  CRON_SECRET: "cron"
});

export type Email = { to: string | string[]; subject: string; html: string };
type Subscription = {
  id: string;
  status: string;
  customer?: string;
  default_payment_method?: string;
  latest_invoice?: { id: string; status: string };
  cancel_at_period_end: boolean;
  metadata: Record<string, string>;
  cancellation_details: { reason: string | null; comment: string | null };
  items: {
    data: {
      id: string;
      price: { id: string };
      current_period_end: number;
    }[];
  };
};

export const db = new FakeDatabase();
export const emails: Email[] = [];
/** Os caminhos dos ficheiros que estão no Storage. */
export const files = new Set<string>();
/** O que o site pediu ao Stripe, por ordem. */
export const stripeCalls: { action: string; id: string; params?: unknown }[] =
  [];

const users = new Map<string, string>();
const appMetadata = new Map<string, Record<string, unknown>>();
/** Os outros sites que um teste simula, pelo endereço. */
const sites = new Map<
  string,
  (request: Request) => Response | Promise<Response>
>();
/** Os códigos dos links de confirmação, que só servem uma vez. */
const emailLinks = new Map<string, string>();
/** Quantos dos próximos emails o Resend recusa. */
let emailFailures = 0;
const subscriptions = new Map<string, Subscription>();
/** Sessões da app: o código que ela envia e a pessoa a quem pertence. */
const appTokens = new Map<string, string>();
let sessionUserId: string | null = null;

/** O que o RevenueCat sabe das compras de cada dono. */
export const storePurchases = new Map<string, Record<string, unknown>>();

const realStripe = new Stripe("sk_test_inventada");

/** As páginas de pagamento abertas, pelo id. */
const checkoutSessions = new Map<string, Record<string, unknown>>();
/** Quantos dos próximos pedidos ao Stripe falham. */
let stripeFailures = 0;

function failIfAsked() {
  if (stripeFailures === 0) return;
  stripeFailures -= 1;
  throw new Error("falha simulada do Stripe");
}

function getSubscription(id: string) {
  const subscription = subscriptions.get(id);
  if (!subscription) throw new Error(`Subscrição desconhecida: ${id}`);
  return subscription;
}

const fakeStripe = {
  webhooks: realStripe.webhooks,
  checkout: {
    sessions: {
      async create(params: Record<string, unknown>) {
        failIfAsked();
        const id = `cs_${checkoutSessions.size + 1}`;
        stripeCalls.push({ action: "checkout", id, params });
        const session = {
          ...params,
          id,
          url: `https://checkout.stripe.invalid/${id}`,
          status: "open",
          payment_status: "unpaid",
          subscription: null
        };
        checkoutSessions.set(id, session);
        return structuredClone(session);
      },
      async retrieve(id: string) {
        failIfAsked();
        const session = checkoutSessions.get(id);
        if (!session) throw new Error(`Sessão desconhecida: ${id}`);
        return structuredClone(session);
      },
      async expire(id: string) {
        stripeCalls.push({ action: "expire", id });
        checkoutSessions.get(id)!.status = "expired";
      }
    }
  },
  setupIntents: {
    async retrieve(id: string) {
      return { id, payment_method: `pm_${id}` };
    }
  },
  invoices: {
    async pay(id: string, params: unknown) {
      stripeCalls.push({ action: "pay", id, params });
      failIfAsked();
    }
  },
  subscriptions: {
    async retrieve(id: string) {
      failIfAsked();
      return structuredClone(getSubscription(id));
    },
    async update(
      id: string,
      params: {
        items?: { price: string }[];
        metadata?: Record<string, string>;
        cancel_at_period_end?: boolean;
        default_payment_method?: string;
      }
    ) {
      failIfAsked();
      stripeCalls.push({ action: "update", id, params });
      const subscription = getSubscription(id);
      if (params.items) {
        subscription.items.data[0].price.id = params.items[0].price;
      }
      if (params.metadata) subscription.metadata = params.metadata;
      if (params.cancel_at_period_end !== undefined) {
        subscription.cancel_at_period_end = params.cancel_at_period_end;
      }
      if (params.default_payment_method) {
        subscription.default_payment_method = params.default_payment_method;
      }
      return structuredClone(subscription);
    },
    async cancel(id: string, params?: unknown) {
      stripeCalls.push({ action: "cancel", id, params });
      const subscription = getSubscription(id);
      subscription.status = "canceled";
      return structuredClone(subscription);
    }
  }
};

globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);

  const site = sites.get(url.origin);
  if (site && url.pathname !== "/emails") return site(request);
  if (url.origin === "https://api.resend.com") {
    if (emailFailures > 0) {
      emailFailures -= 1;
      return Response.json(
        { name: "application_error", message: "falha simulada" },
        { status: 500 }
      );
    }
    if (url.pathname === "/emails/batch") {
      const batch = (await request.json()) as Email[];
      emails.push(...batch);
      return Response.json({
        data: batch.map(() => ({ id: crypto.randomUUID() }))
      });
    }
    emails.push((await request.json()) as Email);
    return Response.json({ id: crypto.randomUUID() });
  }
  if (url.origin === "https://api.revenuecat.com") {
    if (request.headers.get("authorization") !== "Bearer sk_loja") {
      return Response.json({ message: "Invalid API key" }, { status: 401 });
    }
    const id = decodeURIComponent(url.pathname.split("/").pop()!);
    return Response.json({
      subscriber: { subscriptions: storePurchases.get(id) ?? {} }
    });
  }
  if (url.origin !== SUPABASE_URL) {
    throw new Error(`Pedido inesperado para fora dos testes: ${url.origin}`);
  }
  if (url.pathname.startsWith("/auth/v1/admin/users/")) {
    const id = url.pathname.split("/").pop()!;
    const email = users.get(id);
    if (email && request.method === "DELETE") {
      if (!db.removeUser(id)) {
        return Response.json({ message: "Database error" }, { status: 500 });
      }
      users.delete(id);
      return Response.json({});
    }
    if (email && request.method === "PUT") {
      const changes = (await request.json()) as {
        app_metadata?: Record<string, unknown>;
      };
      if (changes.app_metadata) appMetadata.set(id, changes.app_metadata);
    }
    return email
      ? Response.json({ id, email, app_metadata: appMetadata.get(id) ?? {} })
      : Response.json({ message: "User not found" }, { status: 404 });
  }
  if (url.pathname === "/auth/v1/verify") {
    const { token_hash } = (await request.json()) as { token_hash: string };
    const id = emailLinks.get(token_hash);
    emailLinks.delete(token_hash);
    return id
      ? Response.json({
          access_token: "sessao",
          refresh_token: "renovar",
          token_type: "bearer",
          expires_in: 3600,
          user: { id, email: users.get(id) }
        })
      : Response.json(
          { code: "otp_expired", message: "expired" },
          { status: 403 }
        );
  }
  if (url.pathname === "/auth/v1/user") {
    const token = request.headers.get("authorization")?.replace("Bearer ", "");
    const id = appTokens.get(token ?? "");
    return id
      ? Response.json({ id, email: users.get(id) })
      : Response.json({ message: "invalid JWT" }, { status: 403 });
  }
  if (url.pathname === "/storage/v1/object/list/business-media") {
    const { prefix } = (await request.json()) as { prefix: string };
    return Response.json(
      [...files]
        .filter((path) => path.startsWith(`${prefix}/`))
        .map((path) => ({ name: path.slice(prefix.length + 1) }))
    );
  }
  if (url.pathname === "/storage/v1/object/business-media") {
    const { prefixes } = (await request.json()) as { prefixes: string[] };
    prefixes.forEach((path) => files.delete(path));
    return Response.json([]);
  }
  if (url.pathname.startsWith("/storage/v1/")) {
    return Response.json({ Key: "ficheiro" });
  }
  return db.handle(request);
};

/** Cliente com a sessão de quem está a usar o site. Não simula as regras RLS. */
function createSessionClient() {
  const client = createClient(SUPABASE_URL, "anon", {
    auth: { persistSession: false }
  });
  client.auth.getUser = (async () =>
    sessionUserId
      ? {
          data: {
            user: { id: sessionUserId, email: users.get(sessionUserId) }
          },
          error: null
        }
      : {
          data: { user: null },
          error: new Error("Sem sessão")
        }) as unknown as typeof client.auth.getUser;
  return client;
}

/** O que as rotas deixam para depois de responder, com `after`. */
const afterResponse: Promise<unknown>[] = [];

const replacements: [RegExp, () => unknown][] = [
  [/^server-only$/, () => ({})],
  [/^next\/cache$/, () => ({ revalidatePath: () => {} })],
  [/^browser-image-compression$/, () => ({})],
  [/\/supabase\/server$/, () => ({ createClient: createSessionClient })],
  [/\/supabase\/client$/, () => ({ supabase: createSessionClient() })],
  [/\/stripe\/server$/, () => ({ stripe: fakeStripe })]
];

type Loader = (request: string, ...rest: unknown[]) => unknown;
const internals = Module as unknown as { _load: Loader };
const load = internals._load;
internals._load = function (request, ...rest) {
  if (request === "next/server") {
    const original = load.call(this, request, ...rest) as object;
    return {
      ...original,
      after: (task: () => Promise<unknown>) => {
        afterResponse.push(task());
      }
    };
  }
  const replacement = replacements.find(([pattern]) => pattern.test(request));
  return replacement ? replacement[1]() : load.call(this, request, ...rest);
};

const requireFromRoot = createRequire(`${process.cwd()}/package.json`);

/** Carrega um ficheiro do site, a partir da raiz, com as peças de teste. */
export function loadModule<T>(path: string) {
  return requireFromRoot(`./${path}`) as T;
}

/** Espera pelo que ficou para depois da resposta, como os emails. */
export async function finishAfterResponse() {
  await Promise.all(afterResponse.splice(0));
}

export function reset() {
  afterResponse.length = 0;
  db.reset();
  files.clear();
  emails.length = 0;
  stripeCalls.length = 0;
  storePurchases.clear();
  users.clear();
  appMetadata.clear();
  emailFailures = 0;
  subscriptions.clear();
  checkoutSessions.clear();
  stripeFailures = 0;
  sites.clear();
  emailLinks.clear();
  appTokens.clear();
  sessionUserId = null;
  addUser(ADMIN_ID, "montra@exemplo.pt");
}

export function addUser(
  id: string,
  email: string,
  metadata: Record<string, unknown> = {}
) {
  users.set(id, email);
  appMetadata.set(id, metadata);
}

export function hasUser(id: string) {
  return users.has(id);
}

export function getAppMetadata(id: string) {
  return appMetadata.get(id);
}

/** Responde em vez de outro site, como o mapa, a Câmara ou a Meta. */
export function mockSite(
  origin: string,
  handler: (request: Request) => Response | Promise<Response>
) {
  sites.set(origin, handler);
}

/** O link de confirmação que o Supabase manda por email. */
export function addEmailLink(tokenHash: string, userId: string) {
  emailLinks.set(tokenHash, userId);
}

export function failNextStripe() {
  stripeFailures += 1;
}

/** Como se a pessoa tivesse pago na página do Stripe. */
export function completeCheckout(id: string, subscription: string) {
  Object.assign(checkoutSessions.get(id)!, {
    status: "complete",
    payment_status: "paid",
    subscription
  });
}

/** Um pedido de uma tarefa automática ou de uma página, com `nextUrl`. */
export function getRequest(path: string, authorization?: string) {
  const url = `https://exemplo.pt${path}`;
  return Object.assign(
    new Request(url, { headers: authorization ? { authorization } : {} }),
    { nextUrl: new URL(url) }
  );
}

export function failNextEmail() {
  emailFailures += 1;
}

export function signIn(userId: string | null) {
  sessionUserId = userId;
}

/** Uma sessão da app, que chega no cabeçalho e não nos cookies. */
export function signInToApp(userId: string) {
  const token = `app-${userId}`;
  appTokens.set(token, userId);
  return token;
}

export function addSubscription(
  id: string,
  priceId: string,
  changes: Partial<Subscription> = {}
) {
  const subscription: Subscription = {
    id,
    status: "active",
    cancel_at_period_end: false,
    metadata: {},
    cancellation_details: { reason: null, comment: null },
    items: {
      data: [
        {
          id: `item_${id}`,
          price: { id: priceId },
          current_period_end: Date.parse("2027-02-01T00:00:00Z") / 1000
        }
      ]
    },
    ...changes
  };
  subscriptions.set(id, subscription);
  return subscription;
}

/** Um aviso do Stripe, assinado como os verdadeiros. */
export function stripeEvent(type: string, object: unknown) {
  const payload = JSON.stringify({
    id: `evt_${crypto.randomUUID()}`,
    object: "event",
    type,
    data: { object }
  });
  return new Request("https://exemplo.pt/api/stripe/webhook", {
    method: "POST",
    body: payload,
    headers: {
      "stripe-signature": realStripe.webhooks.generateTestHeaderString({
        payload,
        secret: WEBHOOK_SECRET
      })
    }
  });
}

export function jsonRequest(body: unknown, method = "POST", token?: string) {
  return new Request("https://exemplo.pt/api", {
    method,
    body: JSON.stringify(body),
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {})
    }
  });
}

/** As falhas simuladas enchem o resultado dos testes de erros esperados. */
export function silenceLogs() {
  console.log = () => {};
  console.warn = () => {};
  console.error = () => {};
}
