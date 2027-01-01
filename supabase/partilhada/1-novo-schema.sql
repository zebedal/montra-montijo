-- Prepara um schema novo num projeto Supabase que já serve outro site. Corre
-- uma vez, antes das tabelas, convertido com `scripts/render-sql.ts`.
-- Não é uma migração: num projeto com um só site, não é preciso.

create schema if not exists public;

-- O Supabase só dá estas permissões no `public`. As tabelas continuam fechadas
-- pelas regras RLS, que cada uma tem de ativar.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public
  grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public
  grant execute on functions to anon, authenticated, service_role;

-- As pastas de imagens deste site. Os limites de `business-media` vêm depois,
-- nas migrações.
insert into storage.buckets (id, name)
values
  ('business-media', 'business-media'),
  ('category-hero', 'category-hero')
on conflict (id) do nothing;
update storage.buckets set "public" = true
where id in ('business-media', 'category-hero');
