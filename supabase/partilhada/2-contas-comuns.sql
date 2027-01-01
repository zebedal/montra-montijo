-- Num projeto Supabase com mais do que um site, as contas são comuns. Isto
-- separa o que é de cada um. Corre em **todos** os schemas, incluindo `public`,
-- depois das tabelas e com todos os sites já no código que o usa.
-- Não é uma migração: num projeto com um só site, não é preciso.

-- 1. Cada registo cria o perfil só no site onde foi feito, que o indica em
--    `db_schema`. Sem essa indicação (Google, painel do Supabase), é o site que
--    cria o perfil na primeira entrada.
--    Um erro aqui nunca pode travar os registos dos outros sites.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.raw_user_meta_data ->> 'db_schema' = 'public' then
    insert into public.profiles (id)
    values (new.id)
    on conflict (id) do nothing;
  end if;

  return new;
exception when others then
  raise warning 'Perfil por criar em %: %', 'public', sqlerrm;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- `auth.users` é comum: o nome do gatilho tem de ser diferente em cada schema.
do $$
begin
  if not exists (
    select 1 from pg_catalog.pg_trigger
    where tgrelid = 'auth.users'::regclass
      and tgfoid = 'public.handle_new_user()'::regprocedure
  ) then
    execute format(
      'create trigger %I after insert on auth.users
       for each row execute function public.handle_new_user()',
      'on_auth_user_created_' || 'public'
    );
  end if;
end $$;

-- 2. Apagar a conta num site só apaga o login se nenhum outro schema tiver
--    dados dessa pessoa. Procura em todas as tabelas ligadas a `auth.users`,
--    para não depender de uma lista de sites. Ficam de fora as ligações que a
--    base de dados só esvazia ao apagar a conta (`on delete set null`), como o
--    antigo dono numa reivindicação: não são dados da pessoa nem se perdem.
create or replace function public.account_has_data_elsewhere(p_user_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  link record;
  found_data boolean;
begin
  for link in
    select n.nspname, c.relname, a.attname
    from pg_catalog.pg_constraint k
    join pg_catalog.pg_class c on c.oid = k.conrelid
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    join pg_catalog.pg_attribute a
      on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
    where k.contype = 'f'
      and k.confrelid = 'auth.users'::regclass
      and k.confdeltype not in ('n', 'd')
      and n.nspname not in ('auth', 'storage', 'public')
  loop
    execute format(
      'select exists (select 1 from %I.%I where %I = $1)',
      link.nspname, link.relname, link.attname
    ) into found_data using p_user_id;

    if found_data then
      return true;
    end if;
  end loop;

  return false;
end;
$$;

revoke execute on function public.account_has_data_elsewhere(uuid)
from public, anon, authenticated;
grant execute on function public.account_has_data_elsewhere(uuid) to service_role;

notify pgrst, 'reload schema';
