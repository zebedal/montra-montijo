-- As compras do Destaque feitas na app, com a Apple ou a Google: uma linha por
-- negócio, com o último estado que a loja confirmou.
-- Aplica-se ANTES de pôr a variável REVENUECAT_API_KEY na Vercel. Sem essa
-- chave, o site não usa esta tabela.
create table public.store_subscriptions (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  store text not null check (store in ('app_store', 'play_store', 'test_store')),
  product_id text not null,
  transaction_id text,
  status text not null check (status in ('active', 'past_due', 'canceled')),
  cancel_at_period_end boolean not null default false,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Só o servidor usa esta tabela: fica sem regras de acesso.
alter table public.store_subscriptions enable row level security;
revoke all on public.store_subscriptions from anon, authenticated;

-- Para voltar atrás: drop table public.store_subscriptions;
