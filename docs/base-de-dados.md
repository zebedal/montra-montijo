# Base de dados

A base de dados é PostgreSQL, no Supabase. Este documento foi feito a partir do código e das migrações, sem acesso à base de dados real.

**Por confirmar** quer dizer que falta comparar com uma exportação do esquema de produção.

## Estado do repositório

As migrações em `supabase/migrations/` começam a 22/07/2026 e partem de uma base de dados que já existia. Só com o repositório **não é possível recriar a base de dados**: faltam 13 tabelas e a função de pesquisa.

## Tabelas sem SQL de criação

As colunas são as que o código ou as migrações usam. Pode haver outras. Tipos, chaves, índices, valores por omissão e regras RLS estão **por confirmar**, salvo indicação.

| Tabela | Para que serve | Colunas conhecidas |
| --- | --- | --- |
| `businesses` | Negócios | Ver a secção seguinte |
| `categories` | Categorias | `id`, `name`, `slug`, `search_terms`, `sector_id`, `schema_org_type` |
| `profiles` | Dados do utilizador; `id` é o id da conta | `id`, `full_name`, `phone`, `alternative_email`, `welcome_email_sent_at`, `created_at` |
| `favorites` | Negócios favoritos | `id`, `user_id`, `business_id`, `created_at` |
| `events` | Agenda | `id`, `title`, `slug`, `description_text`, `event_date`, `categories`, `image_url`, `source_guid`, `source_url`, `source_name`, `created_at`, `updated_at` |
| `business_events` | Visitas e cliques, para as estatísticas (não é a agenda) | `business_id`, `event_type`, `metadata`, `created_at` |
| `business_hours` | Horários, com vários períodos por dia | `id`, `business_id`, `day`, `open_time`, `close_time`, `is_closed`, `period_order` |
| `business_images` | Galeria; `url` guarda o caminho do ficheiro | `id`, `business_id`, `url`, `position` |
| `business_claims` | Reivindicações | `id`, `business_id`, `claimant_user_id`, `current_owner_user_id`, `full_name`, `role_in_business`, `phone`, `message`, `status`, `rejection_reason`, `reviewed_at`, `created_at`, `updated_at` |
| `business_drafts` | Rascunhos antes da publicação | `id`, `user_id`, `data`, `created_at`, `updated_at` |
| `business_draft_images` | Imagens temporárias dos rascunhos | `id`, `draft_id`, `user_id`, `path`, `finalized_at`, `created_at` |
| `stripe_checkouts` | Pagamentos iniciados | `session_id`, `draft_id`, `business_id`, `status`, `error`, `processed_at` |
| `transactional_email_deliveries` | Registo dos emails enviados | `id`, `user_id`, `business_id`, `email_type`, `recipient_email`, `sent_at` |

O código também depende de:

- unicidade de `favorites (user_id, business_id)` e de `events (source_guid)`, usadas em `onConflict`. **Por confirmar.**
- estados `pending`, `approved`, `rejected` e `cancelled` em `business_claims`. **Por confirmar** se há uma restrição na base de dados.
- leitura pública dos horários de negócios visíveis e índice único por negócio, dia e período em `business_hours`. Estes estão nas migrações.

### Colunas conhecidas de `businesses`

- **Identificação:** `id`, `user_id`, `category_id`, `name`, `slug`, `description`, `logo_url`
- **Contactos:** `phone`, `whatsapp_phone`, `email`, `website`, `facebook`, `instagram`
- **Morada:** `street`, `number`, `postal_code`, `city`, `latitude`, `longitude`
- **Estado:** `is_visible`, `is_24_hours`, `created_at`, `updated_at`
- **Plano:** `plan` (`free`, `featured` ou `premium`), `stripe_subscription_id`, `subscription_status`, `cancel_at_period_end`, `current_period_end`
- **Botão próprio:** `primary_cta_enabled`, `primary_cta_type`, `primary_cta_destination`, `primary_cta_url`, `primary_cta_message`

## Tabelas criadas pelas migrações

Todas têm RLS ativa. As colunas e as regras completas estão nos ficheiros SQL.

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

## Função e ficheiros

- **`search_businesses(p_query, p_limit, p_offset)`**: usada na pesquisa. O SQL não está no repositório. **Por confirmar.**
- **`business-media`** (Storage): logótipos, galerias, campanhas e imagens temporárias.
- **`category-hero`** (Storage): imagens das categorias, com o nome `<slug>.webp`.

As regras de acesso aos dois espaços de ficheiros estão **por confirmar**.

## Migrações

O repositório não tem configuração da Supabase CLI nem um comando para aplicar migrações. **Por confirmar** como têm sido aplicadas e se todas estão em produção.

Para uma alteração nova:

1. Cria `supabase/migrations/AAAAMMDDHHMMSS_descricao.sql`, com data e hora completas.
2. Ativa RLS e define as regras de acesso em cada tabela nova.
3. Atualiza este documento no mesmo pull request.
4. Aplica a migração só com autorização e antes de publicar o código que depende dela.

Cuidados com as migrações existentes:

- **Não corras `20260728230000_add_featured_business_plan.sql` sem confirmar antes o estado da base de dados.** Passa todos os negócios `premium` para `featured`. Se já houver clientes Premium, perdem o acesso às campanhas.
- `20260728203000_make_campaign_content_optional.sql` só pode correr uma vez: a segunda dá erro, porque a restrição já existe.
- Vários ficheiros têm só a data no nome e repetem o mesmo prefixo (por exemplo, `20260727_`). A Supabase CLI usa esse prefixo como versão, por isso é preciso resolver as repetições antes de a usar.

## O que falta

É precisa uma exportação **só do esquema** de produção, sem dados:

```bash
supabase db dump --db-url "<ligação à base de dados>" --schema public -f esquema.sql
```

Não guardes a ligação no repositório: contém a palavra-passe. O comando não inclui as regras de acesso do Storage, que têm de ser vistas à parte no painel do Supabase.

Com a exportação, falta confirmar as colunas, os tipos, as restrições, os índices e as regras RLS, acrescentar o SQL em falta como ponto de partida e retirar daqui as notas "por confirmar".
