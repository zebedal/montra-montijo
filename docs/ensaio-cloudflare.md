# Ensaio na Cloudflare

Cópia do site a correr no Cloudflare Workers, com o adaptador [OpenNext](https://opennext.js.org/cloudflare). Foi testada a 01/01/2027, só localmente, no simulador da Cloudflare. **O site continua na Vercel** e este ramo não é para juntar a `develop` nem a `main`.

## Proteções da cópia

- Os pedidos ao Stripe, ao Resend e à Meta feitos com `fetch` são travados em `cloudflare/worker.ts`: vão para um servidor de imitação (`TRIAL_MOCK_URL`) ou dão erro.
- Não tem tarefas agendadas (`crons` vazio) nem endereço público (`workers_dev` a `false`).
- Todas as respostas levam `X-Robots-Tag: noindex`.
- Usa só uma base de dados de teste. O `build` grava no resultado os valores do `.env.local`, por isso este ficheiro nunca pode ter chaves de produção.

## Correr

Com um Supabase de teste no `.env.local` e `CRON_SECRET` e `TRIAL_MOCK_URL` no `.dev.vars`:

```bash
yarn ensaio:build
yarn ensaio:local   # http://localhost:8787
```

## O que foi preciso mudar

| Mudança | Porquê |
| --- | --- |
| Next.js 16.4.6 para 16.5.3 | O adaptador exige 16.5.2 ou superior |
| `Stripe.createFetchHttpClient()` em `lib/stripe/server.ts` | O cliente por omissão espera pelo evento `secureConnect`, que a Cloudflare não emite: todos os pedidos ao Stripe ficavam pendurados |
| `sharp` fixado em `resolutions` | O yarn misturava duas versões e o simulador de imagens bloqueava |
| Tarefas em `cloudflare/scheduled-tasks.ts` | A Cloudflare não lê `vercel.json`, e nela `1` é domingo: o resumo semanal usa `MON` |
| `x-forwarded-for` refeito a partir de `cf-connecting-ip` | Os limites contra abusos leem o primeiro endereço, que na Cloudflare pode vir do visitante |

## O que falta para mudar a sério

- Substituir as estatísticas de visitas da Vercel (`components/analytics/VisitAnalytics.tsx`), que fora de lá não funcionam.
- Passar os servidores DNS do domínio para a Cloudflare, com todos os registos, incluindo os do email.
- Tirar as proteções do ensaio de `cloudflare/worker.ts`, ligar as tarefas em `wrangler.jsonc` e desligá-las na Vercel no mesmo momento.
- Guardar as chaves com `wrangler secret put` e confirmar que o `build` não as grava no resultado.
- Confirmar num endereço real a rapidez, o tempo de processamento, o Turnstile, o login com o Google e um pagamento de teste.

O suporte do OpenNext ao `proxy.ts`, que protege a área de cliente, ainda é experimental. O plano gratuito da Cloudflare não serve: permite 10 ms de processamento por pedido e as páginas gastam 20 a 35 ms.
