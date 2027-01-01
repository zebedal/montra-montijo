/**
 * Proteção contra bots da Cloudflare (Turnstile). A chave do site é pública; a
 * secreta está só no Supabase, que é quem confirma cada pedido. Ver
 * `docs/protecao-contra-bots.md`.
 */
export const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";

const SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/** Tempo máximo à espera da Cloudflare quando não é pedido nada à pessoa. */
const SILENT_TIMEOUT_MS = 15_000;

type TurnstileOptions = {
  sitekey: string;
  appearance: "interaction-only";
  size: "flexible";
  theme: "light";
  language: "pt";
  retry: "never";
  callback: (token: string) => void;
  "error-callback": () => boolean;
  "timeout-callback": () => void;
  "unsupported-callback": () => void;
  "before-interactive-callback": () => void;
};

type Turnstile = {
  render: (container: HTMLElement, options: TurnstileOptions) => string;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let scriptPromise: Promise<void> | null = null;

export function loadCaptcha(): Promise<void> {
  if (!TURNSTILE_SITE_KEY || window.turnstile) {
    return Promise.resolve();
  }

  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");

    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      // Permite tentar de novo, por exemplo depois de uma falha de rede.
      script.remove();
      scriptPromise = null;
      reject(new Error("O Turnstile não carregou."));
    };

    document.head.appendChild(script);
  });

  return scriptPromise;
}

/**
 * Pede um código novo, porque cada um só serve para um pedido. Se a Cloudflare
 * falhar, devolve `undefined` e deixa o Supabase decidir: com a proteção ligada
 * recusa o pedido (`captcha_failed`), com ela desligada aceita-o.
 */
export function requestCaptchaToken(
  container: HTMLElement | null,
  signal: AbortSignal
): Promise<string | undefined> {
  if (!TURNSTILE_SITE_KEY || !container || signal.aborted) {
    return Promise.resolve(undefined);
  }

  return new Promise((resolve) => {
    let widgetId: string | undefined;
    let isDone = false;

    const finish = (token?: string) => {
      if (isDone) {
        return;
      }

      isDone = true;
      window.clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);

      if (widgetId) {
        window.turnstile?.remove(widgetId);
      }

      resolve(token);
    };
    const onAbort = () => finish();
    const timer = window.setTimeout(finish, SILENT_TIMEOUT_MS);

    signal.addEventListener("abort", onAbort);

    loadCaptcha()
      .then(() => {
        if (isDone || !window.turnstile) {
          finish();
          return;
        }

        widgetId = window.turnstile.render(container, {
          sitekey: TURNSTILE_SITE_KEY,
          appearance: "interaction-only",
          size: "flexible",
          theme: "light",
          language: "pt",
          retry: "never",
          callback: finish,
          "error-callback": () => {
            finish();
            return true;
          },
          "timeout-callback": () => finish(),
          "unsupported-callback": () => finish(),
          "before-interactive-callback": () => {
            // A pessoa tem de carregar na caixa: já não há pressa.
            window.clearTimeout(timer);
            container.scrollIntoView({ block: "nearest" });
          }
        });
      })
      .catch(() => finish());
  });
}
