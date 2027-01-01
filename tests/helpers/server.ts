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
/** O que o site pediu ao Stripe, por ordem. */
export const stripeCalls: { action: string; id: string; params?: unknown }[] =
  [];

/** Ficheiros apagados no Storage, por pasta. */
export const removedFiles: { bucket: string; paths: string[] }[] = [];

type Checkout = { status: string; subscription: string | null };

const users = new Map<string, string>();
const checkouts = new Map<string, Checkout>();
/** `null` é uma base de dados só com este site, sem a função. */
let hasDataElsewhere: boolean | "error" | null = null;
const subscriptions = new Map<string, Subscription>();
/** Sessões da app: o código que ela envia e a pessoa a quem pertence. */
const appTokens = new Map<string, string>();
let sessionUserId: string | null = null;

const realStripe = new Stripe("sk_test_inventada");

function getSubscription(id: string) {
  const subscription = subscriptions.get(id);
  if (!subscription) throw new Error(`Subscrição desconhecida: ${id}`);
  return subscription;
}

const fakeStripe = {
  webhooks: realStripe.webhooks,
  checkout: {
    sessions: {
      async retrieve(id: string) {
        const session = checkouts.get(id);
        if (!session) {
          throw Object.assign(new Error("No such checkout.session"), {
            code: "resource_missing"
          });
        }
        return { id, ...session };
      },
      async expire(id: string) {
        stripeCalls.push({ action: "expire", id });
        checkouts.get(id)!.status = "expired";
      }
    }
  },
  subscriptions: {
    async retrieve(id: string) {
      return structuredClone(getSubscription(id));
    },
    async update(
      id: string,
      params: {
        items?: { price: string }[];
        metadata?: Record<string, string>;
      }
    ) {
      stripeCalls.push({ action: "update", id, params });
      const subscription = getSubscription(id);
      if (params.items) {
        subscription.items.data[0].price.id = params.items[0].price;
      }
      if (params.metadata) subscription.metadata = params.metadata;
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

  if (url.origin === "https://api.resend.com") {
    emails.push((await request.json()) as Email);
    return Response.json({ id: crypto.randomUUID() });
  }
  if (url.origin !== SUPABASE_URL) {
    throw new Error(`Pedido inesperado para fora dos testes: ${url.origin}`);
  }
  if (url.pathname.startsWith("/auth/v1/admin/users/")) {
    const id = url.pathname.split("/").pop()!;
    const email = users.get(id);
    if (request.method === "DELETE") {
      users.delete(id);
      return Response.json({});
    }
    return email
      ? Response.json({ id, email })
      : Response.json({ message: "User not found" }, { status: 404 });
  }
  if (url.pathname === "/rest/v1/rpc/account_has_data_elsewhere") {
    if (hasDataElsewhere === null || hasDataElsewhere === "error") {
      const isMissing = hasDataElsewhere === null;
      return Response.json(
        { code: isMissing ? "PGRST202" : "57014", message: "falha simulada" },
        { status: isMissing ? 404 : 500 }
      );
    }
    return Response.json(hasDataElsewhere);
  }
  if (url.pathname === "/auth/v1/user") {
    const token = request.headers.get("authorization")?.replace("Bearer ", "");
    const id = appTokens.get(token ?? "");
    return id
      ? Response.json({ id, email: users.get(id) })
      : Response.json({ message: "invalid JWT" }, { status: 403 });
  }
  if (url.pathname.startsWith("/storage/v1/")) {
    if (request.method === "DELETE") {
      removedFiles.push({
        bucket: url.pathname.split("/").pop()!,
        paths: ((await request.json()) as { prefixes: string[] }).prefixes
      });
      return Response.json([]);
    }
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

const replacements: [RegExp, () => unknown][] = [
  [/^server-only$/, () => ({})],
  [/^browser-image-compression$/, () => ({})],
  [/\/supabase\/server$/, () => ({ createClient: createSessionClient })],
  [/\/supabase\/client$/, () => ({ supabase: createSessionClient() })],
  [/\/stripe\/server$/, () => ({ stripe: fakeStripe })]
];

type Loader = (request: string, ...rest: unknown[]) => unknown;
const internals = Module as unknown as { _load: Loader };
const load = internals._load;
internals._load = function (request, ...rest) {
  const replacement = replacements.find(([pattern]) => pattern.test(request));
  return replacement ? replacement[1]() : load.call(this, request, ...rest);
};

const requireFromRoot = createRequire(`${process.cwd()}/package.json`);

/** Carrega um ficheiro do site, a partir da raiz, com as peças de teste. */
export function loadModule<T>(path: string) {
  return requireFromRoot(`./${path}`) as T;
}

export function reset() {
  db.reset();
  emails.length = 0;
  stripeCalls.length = 0;
  removedFiles.length = 0;
  checkouts.clear();
  hasDataElsewhere = null;
  users.clear();
  subscriptions.clear();
  appTokens.clear();
  sessionUserId = null;
  addUser(ADMIN_ID, "montra@exemplo.pt");
}

export function addUser(id: string, email: string) {
  users.set(id, email);
}

export function hasUser(id: string) {
  return users.has(id);
}

export function setDataElsewhere(value: boolean | "error" | null) {
  hasDataElsewhere = value;
}

export function addCheckout(
  id: string,
  status: string,
  subscription: string | null = null
) {
  checkouts.set(id, { status, subscription });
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
