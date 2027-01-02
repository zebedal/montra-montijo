-- Os dados da subscrição deixam de se ler com a chave pública, que está à vista
-- no site. As regras RLS escolhem linhas e não colunas: por isso, qualquer
-- pessoa lia estas quatro colunas de todos os negócios visíveis.
-- Aplica-se DEPOIS de publicar o código que as lê no servidor.
-- Uma coluna nova em `businesses` só se lê no site e na app com
-- `grant select (coluna) on public.businesses to anon, authenticated`.
revoke select on public.businesses from anon, authenticated;
grant select (
  id, user_id, category_id, name, slug, description, logo_url,
  phone, whatsapp_phone, email, website, facebook, instagram,
  street, number, postal_code, city, latitude, longitude,
  is_visible, is_24_hours, created_at, updated_at, plan,
  primary_cta_enabled, primary_cta_type, primary_cta_destination,
  primary_cta_url, primary_cta_message
) on public.businesses to anon, authenticated;

-- Um negócio só se apaga pelo servidor, que trata da subscrição no Stripe e das
-- imagens. Diretamente na base de dados, a cobrança continuava.
drop policy if exists "Users can delete own businesses" on public.businesses;
revoke delete on public.businesses from anon, authenticated;

-- Para voltar atrás:
--   grant select, delete on public.businesses to authenticated;
--   grant select on public.businesses to anon;
--   create policy "Users can delete own businesses" on public.businesses
--     for delete to authenticated using (auth.uid() = user_id);
