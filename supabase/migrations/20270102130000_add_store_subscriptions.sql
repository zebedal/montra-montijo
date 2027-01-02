-- As compras do Destaque feitas na app, com a Apple ou a Google. As lojas só
-- deixam ter uma subscrição ativa de cada produto, por isso há vários produtos
-- iguais: cada linha diz que negócio usa cada produto de um dono e o último
-- estado que a loja confirmou.
-- Aplica-se ANTES de pôr a variável REVENUECAT_API_KEY na Vercel. Sem essa
-- chave, o site não usa esta tabela.
create table public.store_subscriptions (
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id text not null,
  -- Fica vazio se o negócio for apagado: a loja pode continuar a cobrar.
  business_id uuid unique references public.businesses (id) on delete set null,
  -- `reserved`: a app abriu o pagamento, mas a loja ainda não confirmou nada.
  status text not null check (status in ('reserved', 'active', 'past_due', 'canceled')),
  store text check (store in ('app_store', 'play_store', 'test_store')),
  transaction_id text,
  cancel_at_period_end boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, product_id),
  check (status = 'reserved' or (store is not null and expires_at is not null))
);

-- Só o servidor usa esta tabela: fica sem regras de acesso.
alter table public.store_subscriptions enable row level security;
revoke all on public.store_subscriptions from anon, authenticated;

-- Para voltar atrás: drop table public.store_subscriptions;
