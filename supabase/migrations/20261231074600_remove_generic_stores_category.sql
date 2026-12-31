-- "Lojas locais" era genérica e nunca teve negócios.
delete from public.categories
where slug = 'lojas-locais'
  and not exists (
    select 1 from public.businesses where businesses.category_id = categories.id
  );
