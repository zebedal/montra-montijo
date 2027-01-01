# Proteção contra bots

O registo, o login com palavra-passe, a recuperação da palavra-passe e o reenvio do email de confirmação passam pelo Turnstile, da Cloudflare. É grátis e quase sempre invisível: a caixa de confirmação só aparece quando a Cloudflare tem dúvidas. O login com o Google não passa por aqui.

O site pede um código à Cloudflare (`lib/auth/captcha.ts`) e envia-o ao Supabase, que o confirma com a chave secreta. Sem a proteção ligada no Supabase, o código é ignorado e nada fica protegido.

## Ligar numa montra

A ordem importa: com a proteção ligada no Supabase e o site sem a chave, **ninguém consegue entrar com email e palavra-passe**.

1. Na Cloudflare, em Turnstile > Add widget, criar um widget em modo Managed com o domínio da montra e o endereço do site de testes na Vercel. O domínio principal já inclui o `www`.
2. Na Vercel, criar `NEXT_PUBLIC_TURNSTILE_SITE_KEY` com a chave pública, em Production e Preview, e publicar de novo: o valor só entra numa publicação nova.
3. Confirmar que o login funciona no site publicado.
4. No Supabase, em Authentication > Attack Protection, ligar «Enable CAPTCHA protection», escolher Turnstile e colar a chave secreta.
5. Confirmar logo o login, o registo e a recuperação.

A chave secreta fica só no Supabase. Cada montra tem o seu widget.

## Se alguém não conseguir entrar

Desligar «Enable CAPTCHA protection» no Supabase tem efeito imediato e não precisa de nova publicação.

Ao desenvolver localmente contra um Supabase com a proteção ligada, o login com palavra-passe só funciona se `localhost` estiver na lista de domínios do widget.

Um formulário novo que chame `signUp`, `signInWithPassword`, `resetPasswordForEmail` ou `resend` tem de enviar `captchaToken`, com `components/auth/useCaptcha.ts`. `tests/captcha.test.ts` falha se faltar.
