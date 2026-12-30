alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.events enable row level security;
alter table public.business_events enable row level security;
alter table public.business_drafts enable row level security;
alter table public.business_draft_images enable row level security;
alter table public.stripe_checkouts enable row level security;
-- Só o servidor usa estas três: ficam sem regras de acesso.
alter table public.stripe_events enable row level security;
alter table public.subscriptions enable row level security;
alter table public.transactional_email_deliveries enable row level security;

-- profiles e categories já têm as regras certas em produção.

create policy "Eventos são públicos"
on public.events for select using (true);

create policy "Proprietários podem consultar estatísticas"
on public.business_events for select to authenticated
using (exists (
  select 1 from public.businesses
  where businesses.id = business_events.business_id
    and businesses.user_id = (select auth.uid())
));

create policy "Utilizadores gerem os seus rascunhos"
on public.business_drafts for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "Utilizadores consultam as suas imagens temporárias"
on public.business_draft_images for select to authenticated
using (user_id = (select auth.uid()));

create policy "Utilizadores registam as suas imagens temporárias"
on public.business_draft_images for insert to authenticated
with check (user_id = (select auth.uid()));

create policy "Utilizadores consultam os seus pagamentos"
on public.stripe_checkouts for select to authenticated
using (exists (
  select 1 from public.business_drafts
  where business_drafts.id = stripe_checkouts.draft_id
    and business_drafts.user_id = (select auth.uid())
));

create policy "Utilizadores iniciam os seus pagamentos"
on public.stripe_checkouts for insert to authenticated
with check (
  status = 'processing' and business_id is null
  and exists (
    select 1 from public.business_drafts
    where business_drafts.id = stripe_checkouts.draft_id
      and business_drafts.user_id = (select auth.uid())
  )
);

