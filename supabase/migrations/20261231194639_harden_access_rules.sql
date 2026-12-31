-- Reforço de segurança. Nenhuma regra muda o que o site já faz.

-- 1. Imagens temporárias: o caminho tem de estar na pasta do próprio rascunho.
--    O servidor apaga estes ficheiros sem passar pelas regras de acesso, por
--    isso um caminho alheio permitia apagar as fotografias de outro negócio.
alter table public.business_draft_images
  add constraint business_draft_images_path_check
  check (starts_with(path, 'drafts/' || draft_id::text || '/'));

-- 2. Reivindicações: quem pede só cria pedidos por analisar e só os cancela.
drop policy if exists "Users can create their own business claims" on public.business_claims;
create policy "Users can create their own business claims"
on public.business_claims for insert to authenticated
with check (
  (select auth.uid()) = claimant_user_id
  and status = 'pending'
  and reviewed_at is null
  and rejection_reason is null
);
revoke update on public.business_claims from anon, authenticated;
grant update (status, updated_at) on public.business_claims to authenticated;

-- 3. Pedidos de orçamento: o dono do negócio só muda o estado.
revoke update on public.business_quote_requests from anon, authenticated;
grant update (status, updated_at) on public.business_quote_requests to authenticated;

-- 4. Visitantes sem sessão nunca escrevem, e há tabelas só do servidor.
revoke insert, update, delete, truncate on all tables in schema public from anon;
revoke all on
  public.customer_invoices,
  public.stripe_events,
  public.subscriptions,
  public.transactional_email_deliveries
from anon, authenticated;

-- 5. Ficheiros: só imagens até 5 MB, e a lista de ficheiros deixa de ser pública.
--    As imagens continuam visíveis pelo endereço, porque o bucket é público.
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png']
where id = 'business-media';

drop policy if exists "Public read business media" on storage.objects;
drop policy if exists "Users can list own uploads" on storage.objects;
create policy "Users can list own uploads"
on storage.objects for select to authenticated
using (
  bucket_id = 'business-media'
  and (
    owner_id = (select auth.uid())::text
    or (
      (storage.foldername(name))[1] = 'businesses'
      and (storage.foldername(name))[2] in (
        select b.id::text from public.businesses b
        where b.user_id = (select auth.uid())
      )
    )
  )
);

-- 6. Funções: a de contas novas só corre no registo, e as outras duas passam a
--    procurar tabelas apenas nos esquemas esperados.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
alter function public.set_updated_at() set search_path = public;
do $$
declare
  fn regprocedure;
begin
  for fn in
    select p.oid::regprocedure from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname = 'search_businesses'
  loop
    execute format('alter function %s set search_path = public, extensions', fn);
  end loop;
end $$;
