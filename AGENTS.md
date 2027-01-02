<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Montra Montijo

Diretório de comércio local do Montijo (https://www.montramontijo.pt). Next.js (App Router), Supabase, Stripe, Resend e Vercel. Arranque e variáveis de ambiente em `README.md`; tabelas e migrações em `docs/base-de-dados.md`.

## Objetivo e escala

O projeto existe para ajudar e dar visibilidade ao comércio local, com planos pagos acessíveis e, mais tarde, eventuais parcerias. É mantido por uma só pessoa: prefere soluções simples, baratas e fáceis de manter, sem infraestrutura nem processos de empresa grande.

## Regras de trabalho

- Responde e escreve os textos do site, dos emails e das mensagens de erro em português de Portugal.
- Trabalha a partir de `develop` e abre os pull requests para `develop`. Um push para `main` publica em produção. No Montijo, o Sérgio autorizou em 30/12/2026 publicar em `main` cada tarefa terminada, com os testes a passar. Ficam de fora o que está escondido ou que ele queira só em `develop`. Esta autorização não vale para as outras montras nem para migrações, envios de emails ou gastos.
- `develop` pode ter funcionalidades ainda escondidas. Para publicar só uma alteração, cria um ramo a partir de `main`, traz os commits dela com `git cherry-pick` e abre outro pull request para `main`.
- As montras de outras terras vão buscar as melhorias ao `main` deste repositório. O que é desta terra (nome, agenda, publicações, cores, fotografias) fica em `terra/`; no resto do código, usa `TERRA`. Separa as melhorias gerais dos dados do Montijo e escreve nos docs os passos manuais: ver `docs/outras-montras.md`.
- As falhas no código comum corrigem-se uma só vez, aqui, mesmo quando é outra montra a encontrá-las: ver «Falhas no código comum» em `docs/outras-montras.md`.
- A app para telemóvel está em `zebedal/montra-app` e usa esta base de dados e algumas rotas de `app/api/`. Antes de mudar essas rotas, vê `docs/app.md`.
- Os skills do Claude são iguais para todas as montras e leem os dados da terra no repositório: ver `docs/skills.md`.
- Usa yarn (existe `yarn.lock`); não cries `package-lock.json`.
- `node_modules/next/dist/docs/` só existe depois de `yarn install`.
- Nunca escrevas segredos nem dados pessoais no repositório. Ao documentar variáveis de ambiente, indica só os nomes.

## Antes de entregar

```bash
yarn test
yarn lint
yarn next typegen && yarn tsc --noEmit
```

Num clone novo, sem `next typegen` (ou `next dev`/`next build`), o `tsc` falha com erros falsos nas importações de imagens. O lint tem dois avisos conhecidos: em `components/auth/AuthPage.tsx`, por causa do `watch()` do React Hook Form, e em `components/business/BusinessForm.tsx`, por causa do `window.location.assign()`.

Os testes estão em `tests/*.test.ts`. A maioria cobre lógica pura: coloca a lógica nova testável em `lib/`. Os das operações do servidor correm as rotas verdadeiras com uma base de dados em memória (`tests/helpers/`), sem contactar o Supabase, o Stripe nem o Resend. Essa base não simula as regras RLS. Correm também em cada pull request (`.github/workflows/testes.yml`).

Uma funcionalidade só está pronta com testes, escritos na mesma alteração. Uma operação do servidor (`app/**/route.ts`) tem de ser carregada com `loadModule` e chamada num teste: `tests/route-coverage.test.ts` falha se faltar alguma. Testa pelo menos:

- o caso normal;
- uma falha a meio (base de dados, Stripe ou email), com `db.failNext`, `failNextStripe` ou `failNextEmail`;
- o mesmo pedido repetido ou dois ao mesmo tempo;
- quem não tem permissão: sem sessão, com outra conta ou sem o segredo da tarefa.

Os testes em `tests/site/` usam o site num browser, com uma base de dados verdadeira e vazia e o Stripe em modo de teste. Correm em cada pull request e só se publica com eles a passar. Se mudares o registo, a criação de negócios, os pedidos de orçamento ou os pagamentos, atualiza-os: ver `docs/testes-no-browser.md`.

Salta um caso só quando não se aplica. Cada falha corrigida traz um teste que falhava antes da correção.

## Onde está o quê

- `app/`: páginas e rotas de API. `app/api/cron/` tem as tarefas automáticas.
- `components/`: interface. Os componentes shadcn ficam em `components/ui/`.
- `terra/`: tudo o que é próprio do Montijo. Nas outras montras, só muda esta pasta e as imagens.
- `lib/queries/`: leituras e escritas no Supabase. `lib/schemas/`: validação com Zod.
- `lib/stripe/`, `lib/resend/`: pagamentos e emails.
- `lib/supabase/client.ts` (browser) e `server.ts` (servidor) usam a sessão do utilizador. `admin.ts` usa a service role, que ignora as regras RLS: só no servidor e depois de validar quem faz o pedido.

## Regras do negócio

| Plano | Valor em `businesses.plan` | Preço | Inclui |
| --- | --- | --- | --- |
| Gratuito | `free` | 0 € | Página, contactos, fotos, horários e pesquisa |
| Destaque | `featured` | 4,99 €/mês | Prioridade, homepage, botão próprio, estatísticas e uma publicação nas redes |
| Premium | `premium` | 9,99 €/mês | Tudo do Destaque mais campanhas na homepage |

- Usa as funções de `lib/business-plan.ts`. "Plano pago" é `featured` ou `premium`; só `premium` dá acesso a campanhas.
- Para ordenar por plano, usa `lib/business-listing.ts`. Ordenar pela coluna `plan` põe o Destaque depois do Gratuito, por ser ordem alfabética.
- Os preços estão escritos em várias páginas e componentes. Se mudarem, procura `4,99` e `9,99` em todo o código e confirma os preços no Stripe.
- Cada conta pode criar até 2 negócios gratuitos (`MAX_FREE_BUSINESSES`, em `lib/free-business-limit.ts`). O mês de Destaque oferecido conta como gratuito; os planos pagos e a conta da Montra não contam. Reivindicar uma ficha e cancelar um plano nunca são bloqueados pelo limite, e ninguém perde negócios por causa dele.
- Um negócio cujo `user_id` é igual a `ADMIN_USER_ID` foi criado pela Montra e ainda não tem dono: pode ser reivindicado e não recebe pedidos de orçamento.
- Os negócios dos concelhos em `TERRA.neighbours` (hoje, só Alcochete) também podem criar página. Cada um tem a sua página em `/concelhos/<slug>`, que só entra no Google com o primeiro negócio de lá, e um filtro por localidade em `/negocios` (`lib/locality-filter.ts`). Os concelhos grandes ficam de fora, porque podem vir a ter montra própria.
- `/zonas/<slug>` junta os negócios de uma zona, pela localidade da morada ou, na Baixa, pela rua (`terra/zones.ts`). Só se cria uma zona com negócios suficientes. A da Baixa não é uma página oficial: não uses o nome «ConVida» nem o logótipo da Comissão da Baixa.
- As fichas criadas pela Montra saem de uma lista aprovada pelo Sérgio, com a fonte de cada dado. Ficam com o `user_id` da Montra e sem convite. O que não se confirmar fica vazio, e a fotografia segue a regra seguinte. Antes de criar, procura duplicados pelo nome, telefone e morada.
- As fotografias de rua com licença aberta (`terra/open-license-photos.ts`) aparecem só enquanto o negócio não tem imagens suas, e sempre com o autor e a licença. Não as ponhas em `business_images` nem as uses nas redes sociais.
- Editar um negócio não muda o seu `slug`, para não partir links já partilhados.
- A aprovação de uma reivindicação transfere o negócio para o requerente e dá-lhe 30 dias de Destaque grátis, uma só vez por negócio (`lib/free-month.ts`). Não há subscrição no Stripe, por isso não conta como cliente pagante nem gera fatura. A tarefa `manage-free-months` avisa perto do fim e devolve a ficha ao Gratuito.
- Os pedidos de serviço (`/fazer-pedido`) são um protótipo escondido em produção. Não retires essa proteção sem autorização do Sérgio: ver `docs/pedidos-de-servico.md`.
- "Perto de mim" (`/perto-de-mim`) ordena só por distância e nunca guarda nem envia a localização. `NEARBY_MAP_ENABLED` a `false` esconde-o: ver `docs/perto-de-mim.md`.
- Os planos comprados na app passam por `lib/store/` e estão fechados até o Sérgio os abrir. Um negócio nunca paga no site e na app ao mesmo tempo: ver `docs/compras-na-app.md`.
- As condições de compra, cancelamento e reembolso estão em `/termos-e-condicoes`. Se mudares o que elas descrevem (pagamentos, ordem dos negócios, suspensão), atualiza-as. O NIF e a morada do responsável só existem na Vercel: ver `docs/informacao-legal.md`.

## Emails

- O convite aos negócios criados pela Montra promete ser "um aviso único". Não o reenvies nem cries outro envio para os mesmos contactos. Publicar uma ficha não envia o convite: só sai para destinatários aprovados pelo Sérgio, com `sendBusinessListingInvitationEmailOnce`, depois de consultada a lista de recusas da DGC.
- A lista do que sai, quando e para quem está em `docs/emails.md`. Atualiza-a quando juntares ou mudares um email.
- Todos usam o modelo de `lib/emails/template.ts`. Os de registo e palavra-passe são colados no painel do Supabase: ver `docs/emails.md`.
- Os emails `...Once` registam o envio em `transactional_email_deliveries`. Nos emails novos, usa `sendOncePerBusiness`, que reserva o envio antes de o email sair.
- Não envies emails reais em testes.

## Redes sociais

- As publicações estão em `terra/posts.ts` e saem sozinhas no dia marcado. Só passam a `approved: true` depois de o Sérgio ver o texto e a imagem: ver `docs/redes-sociais.md`.
- Uma publicação sobre um negócio leva sempre uma fotografia real dele, posta na ficha pelo dono. Sem fotografia, não há publicação.
- Também há publicações sobre funcionalidades já abertas ao público e sobre eventos confirmados na página do organizador. Uma publicação de eventos leva sempre a imagem oficial de cada um. Identifica as entidades envolvidas só com contas oficiais confirmadas.

## Cuidados com dados de produção

- Não apliques migrações nem corras scripts contra produção sem autorização expressa.
- `scripts/import-curated-montijo-businesses.ts` não tem modo de simulação: insere logo negócios visíveis na base de dados configurada no `.env`.
