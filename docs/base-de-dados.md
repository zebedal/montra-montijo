# Base de dados

A base de dados é PostgreSQL 17, no Supabase. Este documento foi comparado com o esquema de produção em 30/12/2026.

## Estado do repositório

As migrações em `supabase/migrations/` começam a 22/07/2026 e partem de uma base de dados que já existia. Por isso, sozinhas não a recriam.

`supabase/esquema.sql` tem a estrutura completa de produção em 02/01/2027: tabelas, funções, permissões, regras de acesso e buckets, sem dados. Serve para criar uma base de dados vazia e é a que os [testes no browser](testes-no-browser.md) usam. Inclui também tabelas de funcionalidades ainda escondidas. Nunca a corras em produção.

## Tabelas sem SQL de criação no repositório

`*` marca as colunas obrigatórias. As chaves `id` são `uuid`, salvo indicação.

| Tabela | Para que serve | Colunas |
| --- | --- | --- |
| `businesses` | Negócios | Ver a secção seguinte |
| `categories` | Categorias; `slug` único | `id`, `name`\*, `slug`\*, `icon`, `search_terms`\* (lista), `schema_org_type`, `sector_id`, `created_at` |
| `profiles` | Dados do utilizador; `id` é o id da conta | `id`, `email`, `full_name`, `phone`, `alternative_email`, `welcome_email_sent_at`, `created_at` |
| `favorites` | Favoritos; um por utilizador e negócio | `id`, `user_id`\*, `business_id`\*, `created_at` |
| `events` | Agenda; `slug` e `source_guid` únicos | `id`, `title`\*, `slug`\*, `description_html`, `description_text`, `event_date`\*, `event_end_date`\* (último dia; igual a `event_date` se for só um), `categories`\* (lista), `image_url`, `source_url`\*, `source_guid`\*, `source_name`\*, `created_at`, `updated_at` |
| `business_events` | Visitas e cliques, para as estatísticas (não é a agenda) | `id`, `business_id`\*, `event_type`\*, `metadata`\* (jsonb), `created_at` |
| `business_hours` | Horários; únicos por negócio, dia e período | `id`, `business_id`\*, `day`\*, `open_time`, `close_time`, `is_closed`, `period_order`\* |
| `business_images` | Galeria; `url` guarda o caminho do ficheiro | `id`, `business_id`\*, `url`\*, `position`, `created_at` |
| `business_claims` | Reivindicações; só uma pendente por utilizador e negócio | `id`, `business_id`\*, `claimant_user_id`\*, `current_owner_user_id`, `full_name`\*, `role_in_business`\*, `phone`, `message`, `status`\* (`pending`, `approved`, `rejected`, `cancelled`), `rejection_reason`, `reviewed_at`, `created_at`, `updated_at` |
| `business_drafts` | Rascunhos antes da publicação | `id`, `user_id`\*, `data`\* (jsonb), `published`\*, `created_at`, `updated_at` |
| `business_draft_images` | Imagens temporárias dos rascunhos | `id`, `draft_id`\*, `user_id`, `path`\*, `finalized_at`, `created_at` |
| `stripe_checkouts` | Pagamentos iniciados | `session_id` (text, chave), `draft_id`\*, `business_id`, `status`\*, `error`, `processed_at`, `created_at` |
| `transactional_email_deliveries` | Emails enviados; um por negócio e tipo. A ativação de plano usa `plan_activated:<plano>:<subscrição>` e a mensalidade em falta usa `renewal_failed:<subscrição>:<fim do período>`. As reivindicações usam `business_claim_received:<pedido>`, `business_claim_approved:<pedido>` e `business_claim_rejected:<pedido>`. O aviso de fim do mês grátis usa `free_month_ending`. A confirmação de orçamento usa `quote_request_confirmation:<pedido>`, com o email de quem pediu e o `user_id` do dono do negócio. O lembrete ao negócio usa `quote_request_reminder:<pedido mais recente do grupo>`. Os pedidos de serviço usam `service_request_...:<pedido>`, da mesma forma: ver [pedidos-de-servico.md](pedidos-de-servico.md). O aviso interno de pagamento usa `payment_received:<fatura do Stripe>`, sem negócio e com o `user_id` da Montra | `id`, `user_id`\*, `business_id`, `email_type`\*, `recipient_email`\*, `sent_at`, `created_at` |
| `subscriptions` | Existe na base de dados, mas o código não a usa | A subscrição fica em `businesses` |
| `stripe_events` | Existe na base de dados, mas o código não a usa | `id` (text, chave), `type`\*, `processed_at`\* |

### Regras de acesso

Todas as tabelas do esquema `public` têm RLS ativa. O servidor, com a service role, ignora estas regras.

| Tabelas | Acesso com a sessão do utilizador |
| --- | --- |
| `categories`, `events` | Leitura pública |
| `businesses` | Leitura pública dos negócios visíveis, menos os dados da subscrição; cada dono edita os seus |
| `business_hours`, `business_images` | Leitura pública dos negócios visíveis; cada dono gere os seus |
| `profiles`, `favorites`, `business_claims`, `business_drafts` | Cada utilizador acede só aos seus |
| `business_draft_images`, `stripe_checkouts` | Cada utilizador consulta e cria só os seus |
| `business_events` | Cada dono consulta os dos seus negócios |
| `transactional_email_deliveries`, `stripe_events`, `subscriptions`, `customer_invoices`, `store_subscriptions` | Nenhum: só o servidor |

Em `businesses`, o dono só pode alterar as colunas do formulário de edição e do botão próprio. O endereço da página (`slug`), o plano, a subscrição, a visibilidade e o dono só mudam pelo servidor ou no painel do Supabase, e os negócios só se criam e apagam pelo servidor. `stripe_subscription_id`, `subscription_status`, `cancel_at_period_end` e `current_period_end` só se leem no servidor, com `supabaseAdmin`. **Uma coluna nova só se lê no site e na app com `grant select (coluna) on public.businesses to anon, authenticated`.** **Uma coluna nova que o dono possa editar precisa de `grant update (coluna) on public.businesses to authenticated`.**

Os caminhos em `logo_url`, `business_images.url` e `business_campaigns.image_path` têm de estar na pasta `businesses/<id do negócio>/`. No Storage, cada utilizador só carrega ficheiros para os seus negócios ou para rascunhos, e só apaga os seus. `business_draft_images.path` tem de estar em `drafts/<id do rascunho>/`. O bucket `business-media` só aceita WebP, JPEG e PNG até 5 MB, e a lista de ficheiros não é pública (as imagens abrem na mesma pelo endereço).

Quem reivindica só pode criar pedidos `pending` e cancelá-los. O dono de um negócio só pode mudar o `status` dos pedidos de orçamento. Visitantes sem sessão não têm permissão de escrita em nenhuma tabela.

### Colunas de `businesses`

- **Identificação:** `id`, `user_id`\*, `category_id`, `name`\*, `slug`\*, `description`\*, `logo_url`
- **Contactos:** `phone`\*, `whatsapp_phone`, `email`, `website`, `facebook`, `instagram`
- **Morada:** `street`, `number`, `postal_code`, `city`, `latitude`, `longitude`
- **Estado:** `is_visible`\*, `is_24_hours`\*, `created_at`, `updated_at`
- **Plano:** `plan`\* (`free`, `featured` ou `premium`), `stripe_subscription_id`, `subscription_status`, `cancel_at_period_end`\*, `current_period_end`. O mês grátis usa `subscription_status` `free_month` e, no fim, `free_month_ended`, sem `stripe_subscription_id`
- **Botão próprio:** `primary_cta_enabled`\*, `primary_cta_type`, `primary_cta_destination`, `primary_cta_url`, `primary_cta_message`

O `slug` é único. Não pode haver dois negócios com o mesmo nome na mesma categoria, sem distinguir maiúsculas nem espaços nas pontas.

Ao apagar uma conta, apagam-se os seus negócios. Ao apagar um negócio, apagam-se os dados ligados a ele, exceto em `stripe_checkouts`, que o código desliga antes.

## Tabelas criadas pelas migrações

As colunas e as regras completas estão nos ficheiros SQL.

| Tabela | Para que serve |
| --- | --- |
| `business_faqs` | Perguntas frequentes de cada negócio |
| `business_services` | Serviços e preços |
| `service_areas` | Lista de concelhos servidos |
| `business_service_areas` | Concelhos servidos por cada negócio |
| `specialties` | Lista de especialidades |
| `category_specialties` | Especialidades possíveis em cada categoria |
| `business_specialties` | Especialidades de cada negócio; um trigger valida-as |
| `business_sectors` | Setores que agrupam as categorias |
| `business_campaigns` | Campanhas; só são públicas se ativas, dentro das datas, e de um negócio visível e Premium |
| `business_quote_requests` | Pedidos de orçamento; cada dono só vê os seus |
| `store_subscriptions` | Destaque comprado na app: que negócio usa cada produto do dono e o último estado que a loja confirmou. Só o servidor a usa. Ver [compras-na-app.md](compras-na-app.md) |
| `customer_invoices` | Faturas-recibo emitidas, uma por mensalidade paga. Só o servidor a usa. Ver [faturacao.md](faturacao.md) |
| `service_requests` | Pedidos de serviço, com `is_test` nos que não vêm do site público. Só o servidor acede. Ver [pedidos-de-servico.md](pedidos-de-servico.md) |
| `service_request_photos` | Fotografia de cada pedido, apagada com ele. Só o servidor acede |
| `service_request_recipients` | Negócios que receberam cada pedido e o que responderam. Só o servidor acede |

## Funções e ficheiros

- **`search_businesses(p_query, p_limit, p_offset)`**: pesquisa negócios visíveis por nome, categoria, termos, descrição e localidade, sem distinguir acentos. Usa a extensão `unaccent`. O site chama-a com o texto sem o nome da terra e também no singular: ver `lib/search-query.ts`.
- **`handle_new_user()`**: cria a linha em `profiles` quando nasce uma conta.
- **`create_service_request(...)`** e **`purge_service_requests()`**: gravam um pedido de serviço, com os limites de envio, e apagam os que passaram do prazo. Só a service role as pode chamar.
- **`set_event_end_date()`**: põe `event_end_date` igual a `event_date` quando falta ou é anterior.
- **`set_updated_at()`**: atualiza `updated_at` em `business_claims`.
- **`business-media`** (Storage, leitura pública): logótipos, galerias, campanhas e imagens temporárias.
- **`category-hero`** (Storage, leitura pública): imagens das categorias, com o nome `<slug>.webp`.

## Migrações

As primeiras 19 migrações foram aplicadas à mão e não constam do histórico da Supabase. O histórico começa em 30/12/2026, com estas entradas:

- `20261230123415_enable_rls_on_exposed_tables`
- `20261230123416_add_offer_campaign_type`, que aplicou o conteúdo de `20260728190000_add_offer_campaign_type.sql`
- `20261230124034_protect_business_plans_and_media`
- `20261231073222_add_missing_categories`
- `20261231074600_remove_generic_stores_category`
- `20261231132353_add_customer_invoices`
- `20261231194639_harden_access_rules`
- `20261231195352_add_service_requests`
- `20270101170137_slug_so_no_servidor`
- `20270101170138_data_de_fim_dos_eventos`

Em 01/01/2027, todas as migrações do repositório estavam em produção, menos as seguintes.

`20270102130000_add_store_subscriptions` está por aplicar. Aplica-se antes de pôr `REVENUECAT_API_KEY` na Vercel.

`20270102000000_hide_subscription_columns` aplica-se **depois** de publicar o código. Com o código anterior, a área de cliente deixa de mostrar os negócios. Para voltar atrás, usa as instruções no fim do ficheiro SQL.

`data_de_fim_dos_eventos` aplica-se **antes** de publicar o código, que sem ela não mostra eventos. O código anterior continua a funcionar com ela. Depois de publicar, corre `sync-town-events` para preencher as datas.

Para uma alteração nova:

1. Cria `supabase/migrations/AAAAMMDDHHMMSS_descricao.sql`, com data e hora completas.
2. Ativa RLS e define as regras de acesso em cada tabela nova.
3. Atualiza este documento no mesmo pull request. Os testes no browser aplicam a migração por cima de `supabase/esquema.sql` e mostram se falha.
4. Aplica a migração só com autorização e antes de publicar o código que depende dela, salvo indicação em contrário no próprio ficheiro.

Cuidados com as migrações existentes:

- **Não corras `20260728230000_add_featured_business_plan.sql` sem confirmar antes o estado da base de dados.** Passa todos os negócios `premium` para `featured`. Se já houver clientes Premium, perdem o acesso às campanhas.
- `20260728203000_make_campaign_content_optional.sql` só pode correr uma vez: a segunda dá erro, porque a restrição já existe.
- Vários ficheiros têm só a data no nome e repetem o mesmo prefixo (por exemplo, `20260727_`). A Supabase CLI usa esse prefixo como versão, por isso é preciso resolver as repetições antes de a usar.
