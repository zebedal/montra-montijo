-- O mínimo para o formulário funcionar: um setor, uma categoria e uma
-- especialidade, todos inventados, mais as zonas de atuação.
insert into public.business_sectors (slug, name, description)
values ('setor-de-teste', 'Setor de teste', 'Só existe nos testes.');

insert into public.categories (name, slug, search_terms, sector_id)
select 'Categoria de teste', 'categoria-de-teste', array['experiencia'], id
from public.business_sectors;

insert into public.specialties (slug, name)
values ('especialidade-de-teste', 'Especialidade de teste');

insert into public.category_specialties (category_id, specialty_id)
select c.id, s.id from public.categories c, public.specialties s;
