// eslint-disable-next-line @typescript-eslint/ban-ts-comment -- o ficheiro só existe depois do build
// @ts-ignore
import openNext from "../.open-next/worker.js";

import { SCHEDULED_TASKS } from "./scheduled-tasks";

type Env = { CRON_SECRET?: string; TRIAL_MOCK_URL?: string };
type Context = { waitUntil(promise: Promise<unknown>): void };

const MOCKED_HOSTS = ["api.stripe.com", "api.resend.com", "graph.facebook.com"];
const realFetch = globalThis.fetch;
let mockUrl: string | undefined;

/** Pagamentos, emails e redes sociais nunca saem da cópia. */
globalThis.fetch = (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);

  if (!MOCKED_HOSTS.includes(url.hostname)) return realFetch(input, init);
  if (!mockUrl) {
    return Promise.reject(new Error(`Desligado no ensaio: ${url.hostname}`));
  }

  return realFetch(
    new Request(`${mockUrl}/${url.hostname}${url.pathname}${url.search}`, request)
  );
};

const worker = {
  async fetch(request: Request, env: Env, context: Context) {
    mockUrl = env.TRIAL_MOCK_URL;

    // A Cloudflare acrescenta ao x-forwarded-for o que o visitante enviar. Só
    // cf-connecting-ip é de confiança para os limites contra abusos.
    const headers = new Headers(request.headers);
    const address = headers.get("cf-connecting-ip");
    if (address) headers.set("x-forwarded-for", address);

    const original: Response = await openNext.fetch(
      new Request(request, { headers }),
      env,
      context
    );
    const response = new Response(original.body, original);
    response.headers.set("X-Robots-Tag", "noindex, nofollow");

    return response;
  },

  async scheduled(event: { cron: string }, env: Env, context: Context) {
    mockUrl = env.TRIAL_MOCK_URL;
    const path = SCHEDULED_TASKS[event.cron];
    if (!path) throw new Error(`Tarefa desconhecida: ${event.cron}`);

    const response: Response = await openNext.fetch(
      new Request(`https://ensaio.invalid${path}`, {
        headers: { Authorization: `Bearer ${env.CRON_SECRET}` }
      }),
      env,
      context
    );
    const body = await response.text();
    console.log(path, response.status, body.slice(0, 500));
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
  }
};

export default worker;
