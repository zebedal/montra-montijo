-- Pedidos de serviço feitos em /fazer-pedido. Só o servidor usa estas tabelas,
-- com a service role. Regras em docs/pedidos-de-servico.md.
create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  -- Só o sha256 do código: quem ler a tabela não consegue abrir o pedido.
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  -- Pedidos feitos fora do site público. Nunca aparecem em produção.
  is_test boolean not null,
  service text not null check (service ~ '^[a-z0-9-]{2,60}$'),
  description text not null default '' check (char_length(description) <= 600),
  details text not null default '' check (char_length(details) <= 300),
  locality text not null check (char_length(locality) between 2 and 120),
  timing text not null check (
    timing in ('as_soon_as_possible', 'this_week', 'this_month', 'flexible')
  ),
  contact_mode text not null check (contact_mode in ('call', 'choose')),
  call_time text not null check (
    call_time in ('any', 'morning', 'afternoon', 'evening')
  ),
  requester_name text not null check (char_length(requester_name) between 2 and 120),
  -- Só algarismos, para contar os pedidos do mesmo telefone.
  requester_phone text not null check (requester_phone ~ '^[239][0-9]{8}$'),
  requester_email text check (char_length(requester_email) between 3 and 160),
  requester_ip_hash text not null check (requester_ip_hash ~ '^[0-9a-f]{64}$'),
  closed_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (contact_mode = 'call' or requester_email is not null)
);

create index service_requests_created_idx
on public.service_requests (created_at desc);
create index service_requests_ip_idx
on public.service_requests (requester_ip_hash, created_at desc);
create index service_requests_phone_idx
on public.service_requests (requester_phone, created_at desc);
create index service_requests_email_idx
on public.service_requests (requester_email, created_at desc);

-- À parte, para as listas não carregarem imagens. Apaga-se com o pedido.
create table public.service_request_photos (
  request_id uuid primary key
    references public.service_requests(id) on delete cascade,
  image bytea not null check (
    octet_length(image) between 100 and 1200000
    and substring(image from 1 for 3) = '\xffd8ff'::bytea
  )
);

create table public.service_request_recipients (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null
    references public.service_requests(id) on delete cascade,
  business_id uuid not null
    references public.businesses(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  seen_at timestamptz,
  response text check (response in ('will_contact', 'interested', 'declined')),
  message text not null default '' check (char_length(message) <= 160),
  responded_at timestamptz,
  chosen_at timestamptz,
  created_at timestamptz not null default now(),
  unique (request_id, business_id)
);

create index service_request_recipients_business_idx
on public.service_request_recipients (business_id, created_at desc);

alter table public.service_requests enable row level security;
alter table public.service_request_photos enable row level security;
alter table public.service_request_recipients enable row level security;

-- O Supabase dá acesso a tabelas novas por omissão. Sem regras e sem
-- permissões, um erro numa das proteções não chega para expor os pedidos.
revoke all on public.service_requests from public, anon, authenticated;
revoke all on public.service_request_photos from public, anon, authenticated;
revoke all on public.service_request_recipients from public, anon, authenticated;
grant select, insert, update, delete on public.service_requests to service_role;
grant select, insert, update, delete on public.service_request_photos to service_role;
grant select, insert, update, delete on public.service_request_recipients to service_role;

/*
 * Grava o pedido, a fotografia e os destinatários de uma só vez. Os limites
 * são contados aqui, com um bloqueio, para que muitos envios ao mesmo tempo
 * não passem entre a contagem e a gravação.
 */
create function public.create_service_request(
  p_request jsonb,
  p_photo text,
  p_recipients jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_test boolean := (p_request->>'is_test')::boolean;
  v_phone text := p_request->>'requester_phone';
  v_email text := nullif(lower(p_request->>'requester_email'), '');
  v_ip text := p_request->>'requester_ip_hash';
  v_id uuid;
begin
  if jsonb_typeof(p_recipients) is distinct from 'array'
    or jsonb_array_length(p_recipients) not between 1 and 200 then
    raise exception 'invalid_recipients';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('create_service_request')
  );

  if (
    select count(*) filter (
        where requester_ip_hash = v_ip and created_at > now() - interval '1 hour'
      ) >= 5
      or count(*) filter (where requester_ip_hash = v_ip) >= 15
      or count(*) filter (where requester_phone = v_phone) >= 5
      or count(*) filter (where requester_email = v_email) >= 5
      or count(*) >= 200
    from public.service_requests
    where created_at > now() - interval '1 day' and is_test = v_test
  ) then
    raise exception 'rate_limited';
  end if;

  insert into public.service_requests (
    token_hash, is_test, service, description, details, locality, timing,
    contact_mode, call_time, requester_name, requester_phone, requester_email,
    requester_ip_hash, expires_at
  )
  values (
    p_request->>'token_hash', v_test, p_request->>'service',
    p_request->>'description', p_request->>'details', p_request->>'locality',
    p_request->>'timing', p_request->>'contact_mode', p_request->>'call_time',
    p_request->>'requester_name', v_phone, v_email, v_ip,
    now() + case when v_test then interval '7 days' else interval '60 days' end
  )
  returning id into v_id;

  if p_photo is not null then
    insert into public.service_request_photos (request_id, image)
    values (v_id, pg_catalog.decode(p_photo, 'base64'));
  end if;

  insert into public.service_request_recipients (request_id, business_id, token_hash)
  select v_id, (item->>'business_id')::uuid, item->>'token_hash'
  from pg_catalog.jsonb_array_elements(p_recipients) as item;

  return v_id;
end;
$$;

-- Apaga de vez os pedidos fora de prazo e os fechados há mais de 30 dias.
create function public.purge_service_requests()
returns integer
language sql
security invoker
set search_path = ''
as $$
  with deleted as (
    delete from public.service_requests
    where expires_at < now() or closed_at < now() - interval '30 days'
    returning 1
  )
  select count(*)::integer from deleted;
$$;

revoke all on function public.create_service_request(jsonb, text, jsonb)
from public, anon, authenticated;
revoke all on function public.purge_service_requests()
from public, anon, authenticated;
grant execute on function public.create_service_request(jsonb, text, jsonb)
to service_role;
grant execute on function public.purge_service_requests() to service_role;

comment on table public.service_requests is
  'Pedidos de serviço. Só o servidor acede. Apagados por purge_service_requests.';
comment on column public.service_requests.requester_ip_hash is
  'Hash irreversível usado exclusivamente para limitação de spam.';
