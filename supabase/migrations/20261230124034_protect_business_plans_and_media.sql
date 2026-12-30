-- 1. O dono edita a página, mas não o plano, a subscrição, a visibilidade ou o dono.
--    O servidor e o painel do Supabase continuam a poder mudar tudo.
--    A criação de negócios já passa só pelo servidor.
drop policy if exists "users can insert own businesses" on public.businesses;
revoke insert, update on public.businesses from anon, authenticated;
grant update (
  name, slug, category_id, description, phone, whatsapp_phone, email, website,
  facebook, instagram, street, number, postal_code, city, latitude, longitude,
  logo_url, is_24_hours, updated_at, primary_cta_enabled, primary_cta_type,
  primary_cta_destination, primary_cta_url, primary_cta_message
) on public.businesses to authenticated;

-- 2. Cada negócio só pode apontar para ficheiros da sua pasta.
alter table public.businesses add constraint businesses_logo_path_check
  check (logo_url is null or starts_with(logo_url, 'businesses/' || id::text || '/'));
alter table public.business_images add constraint business_images_path_check
  check (starts_with(url, 'businesses/' || business_id::text || '/'));
alter table public.business_campaigns add constraint business_campaigns_path_check
  check (starts_with(image_path, 'businesses/' || business_id::text || '/'));

-- 3. Carregar e apagar ficheiros: só nos próprios negócios e rascunhos.
drop policy if exists "Users can upload business media" on storage.objects;
drop policy if exists "Users can delete own uploads" on storage.objects;

create policy "Users can upload business media"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'business-media'
  and (
    (storage.foldername(name))[1] = 'drafts'
    or (
      (storage.foldername(name))[1] = 'businesses'
      and (storage.foldername(name))[2] in (
        select b.id::text from public.businesses b
        where b.user_id = (select auth.uid())
      )
    )
  )
);

create policy "Users can delete own uploads"
on storage.objects for delete to authenticated
using (
  bucket_id = 'business-media'
  and (
    (
      (storage.foldername(name))[1] = 'drafts'
      and owner_id = (select auth.uid())::text
    )
    or (
      (storage.foldername(name))[1] = 'businesses'
      and (storage.foldername(name))[2] in (
        select b.id::text from public.businesses b
        where b.user_id = (select auth.uid())
      )
    )
  )
);

