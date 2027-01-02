# Montra Montijo

Diretório de comércio local do Montijo e de Alcochete: https://www.montramontijo.pt

Os negócios têm uma página com contactos, fotos, horários, serviços e localização. O site inclui pesquisa, favoritos, pedidos de orçamento, agenda de eventos, reivindicação de páginas e os planos pagos Destaque e Premium.

O objetivo é ajudar e dar visibilidade ao comércio local. É um projeto independente, mantido por uma só pessoa, e os planos pagos ajudam a sustentá-lo.

## Tecnologia

- Next.js 16 (App Router), React 19 e TypeScript
- Tailwind CSS 4 e shadcn/ui
- Supabase: base de dados, autenticação e ficheiros
- Stripe: subscrições
- Resend: emails
- Vercel: alojamento e tarefas automáticas

O Prisma está instalado, mas o esquema não tem modelos e o código do site não o usa.

## Arrancar

É preciso Node.js e yarn.

```bash
yarn install
# criar .env.local com as variáveis abaixo
yarn dev
```

O site fica em http://localhost:3000. Se o `.env.local` apontar para o Supabase de produção, tudo o que fizeres localmente altera dados reais.

## Variáveis de ambiente

Os ficheiros `.env*` não entram no repositório.

| Variável | Para que serve |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Endereço do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave pública do Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave de servidor, que ignora as regras RLS. Secreta |
| `ADMIN_USER_ID` | Id do utilizador administrador, dono das páginas criadas pela Montra |
| `NEXT_PUBLIC_APP_URL` | Endereço do site. Por omissão, `https://www.montramontijo.pt` |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Email de contacto. Por omissão, `geral@montramontijo.pt` |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Google Analytics. Tem um valor por omissão no código |
| `STRIPE_SECRET_KEY` | Chave do Stripe. Secreta |
| `STRIPE_WEBHOOK_SECRET` | Validação dos avisos do Stripe. Secreta |
| `STRIPE_PRICE_DESTAQUE` | Id do preço do plano Destaque |
| `STRIPE_PRICE_PREMIUM_CAMPAIGNS` | Id do preço do plano Premium |
| `STRIPE_SEPA_DEBIT_ENABLED` | `true` para oferecer débito direto além do cartão. Só depois de o ativar no Stripe e de juntar `checkout.session.async_payment_failed` aos avisos do webhook |
| `REVENUECAT_API_KEY` | Chave secreta do RevenueCat, que confirma as compras feitas na app. Sem ela, o site funciona sem essas compras. Só depois da migração `store_subscriptions`. Ver [docs/compras-na-app.md](docs/compras-na-app.md). Secreta |
| `REVENUECAT_WEBHOOK_SECRET` | O que o RevenueCat envia no cabeçalho `Authorization` dos avisos. Secreta |
| `STORE_PURCHASES_ENABLED` | `true` deixa comprar o Destaque na app e mostra-o nos textos legais. Só com autorização do Sérgio |
| `STORE_SANDBOX_ENABLED` | `true` aceita compras de teste. Só nos testes e durante a revisão da Apple e da Google |
| `INVOICEXPRESS_ACCOUNT` | Nome da conta no InvoiceXpress, sem `.app.invoicexpress.com`. Ver [docs/faturacao.md](docs/faturacao.md) |
| `INVOICEXPRESS_API_KEY` | Chave da conta no InvoiceXpress. Secreta |
| `INVOICEXPRESS_ENABLED` | `true` para emitir faturas-recibo reais. Só depois do teste em `/admin/faturacao` e de assinar o plano |
| `RESEND_API_KEY` | Envio de emails. Secreta |
| `CRON_SECRET` | Autorização das tarefas automáticas. Secreta |
| `META_ACCESS_TOKEN` | Publicação no Facebook e no Instagram. Sem ela, nada é publicado. Secreta |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Chave pública do Cloudflare Turnstile, que trava bots no registo e no login. Sem ela, não há verificação. Ver [docs/protecao-contra-bots.md](docs/protecao-contra-bots.md) |
| `LEGAL_OWNER_NAME`, `LEGAL_OWNER_TAX_ID`, `LEGAL_OWNER_ADDRESS` | Nome, NIF e morada de quem vende os planos, para `/informacao-legal`. Só na Vercel, em produção. Sem as três, a página não aparece. Ver [docs/informacao-legal.md](docs/informacao-legal.md) |
| `NEARBY_MAP_ENABLED` | Facultativa. `false` esconde "Perto de mim". Ver [docs/perto-de-mim.md](docs/perto-de-mim.md) |
| `SERVICE_REQUESTS_ENABLED` | `true` abre os pedidos de serviço ao público e liga os emails deles. Só tem efeito em produção, e só com autorização do Sérgio. Ver [docs/pedidos-de-servico.md](docs/pedidos-de-servico.md) |
| `REPORT_UNSUBSCRIBE_SECRET` | Assinatura dos links para cancelar relatórios. Se faltar, usa `CRON_SECRET` |

`DATABASE_URL` só é lida pela configuração do Prisma. O script de importação lê `.env`, não `.env.local`.

## Comandos

| Comando | O que faz |
| --- | --- |
| `yarn dev` | Servidor de desenvolvimento |
| `yarn build` / `yarn start` | Compilar / servir a versão compilada |
| `yarn test` | Testes |
| `yarn test:site` | Testes que usam o site num browser, como um cliente (requer o Docker): ver [docs/testes-no-browser.md](docs/testes-no-browser.md) |
| `yarn lint` | Verificação do código |
| `yarn next typegen && yarn tsc --noEmit` | Verificação de tipos |
| `yarn stripe:listen` | Encaminhar avisos do Stripe para o ambiente local (requer a Stripe CLI) |

## Tarefas automáticas

Os emails que estas e outras rotas enviam estão em [docs/emails.md](docs/emails.md).

As rotas em `app/api/cron/` exigem o cabeçalho `Authorization: Bearer <CRON_SECRET>`. Os horários são UTC.

| Rota em `/api/cron/` | O que faz | Agendada em `vercel.json` |
| --- | --- | --- |
| `send-monthly-free-business-reports` | Relatório mensal por email, com uma sugestão. Não sai com menos de 5 visitas e nenhum contacto | Dia 1, às 09:00 |
| `send-incomplete-business-profile-reminders` | Lembrete a páginas incompletas | Todos os dias, às 10:00 |
| `send-quote-request-reminders` | Lembrete único ao negócio dos pedidos de orçamento ainda marcados como novos, 48 a 72 horas depois | Todos os dias, às 09:00 |
| `send-weekly-summary` | Resumo interno da semana anterior, para o email da Montra. Com `?dryRun=true` só mostra os números | Segundas-feiras, às 08:00 |
| `manage-free-months` | Avisa perto do fim do mês grátis de Destaque e devolve a ficha ao Gratuito. Confirma também na loja os planos comprados na app que já deviam ter renovado | Todos os dias, às 07:00 |
| `sync-town-events` | Importa eventos do RSS da Câmara do Montijo | Todos os dias, às 05:00 |
| `publish-social-posts` | Publica no Facebook e no Instagram o que estiver aprovado para o dia: ver [docs/redes-sociais.md](docs/redes-sociais.md) | Todos os dias, às 17:00 e às 19:00 |
| `send-approved-listing-invitations` | Convite único às fichas aprovadas: 16 a 01/01/2027, 12 a 04/01/2027 e 6 a 11/01/2027 | A 01/01, a partir das 15:00. Para os outros dias, agendar na própria manhã, depois de consultar a lista da DGC |
| `send-service-request-emails` | Avisos dos pedidos de serviço às 24 horas e aos dois dias. Desligada até ao lançamento | Todos os dias, às 09:00 e às 18:00 |
| `purge-service-requests` | Apaga os pedidos de serviço fora de prazo | Todos os dias, às 06:30 |
| `cleanup-orphan-draft-images` | Apaga imagens temporárias | Não |

## Publicação

O site corre em Dublin (`regions`, em `vercel.json`), ao lado da base de dados, que está na Irlanda. Longe dela, cada consulta atravessava o Atlântico.

A conta da Vercel está no plano Pro, que cobra o consumo. Para o poupar, os ramos `claude/*` não têm pré-visualização (`vercel.json`): vê o resultado em `develop`.

O trabalho faz-se em `develop`. Um push para `main` publica em produção na Vercel. As migrações da base de dados não estão incluídas no comando de build: ver [docs/base-de-dados.md](docs/base-de-dados.md).

O código serve de base a montras de outras terras, que vão buscar as melhorias ao `main`: ver [docs/outras-montras.md](docs/outras-montras.md).

As regras de trabalho para assistentes de código estão em [AGENTS.md](AGENTS.md).
