-- Acrescenta categorias para tipos de negócio do concelho que não tinham lugar
-- e muda para elas quatro fichas criadas pela Montra.
insert into public.categories (name, slug, search_terms, schema_org_type, sector_id)
select seed.name, seed.slug, seed.search_terms, seed.schema_org_type, business_sectors.id
from (
  values
    ('Móveis e decoração', 'moveis-decoracao', 'comercio', 'FurnitureStore',
      array['móveis', 'moveis', 'mobiliário', 'mobiliario', 'decoração', 'decoracao', 'sofás', 'sofas', 'colchões', 'colchoes', 'cozinhas', 'roupeiros', 'cortinados', 'móveis por medida', 'moveis por medida']),
    ('Materiais de construção e ferragens', 'materiais-construcao', 'casa-construcao', 'HardwareStore',
      array['materiais de construção', 'materiais de construcao', 'ferragens', 'drogaria', 'ferramentas', 'tintas', 'bricolage', 'cimento', 'azulejos', 'vidros', 'vidraceiro']),
    ('Gráficas e publicidade', 'graficas-publicidade', 'servicos', null,
      array['gráfica', 'grafica', 'gráficas', 'graficas', 'tipografia', 'impressão', 'impressao', 'publicidade', 'brindes', 'cartões de visita', 'cartoes de visita', 'design gráfico', 'design grafico', 'sinalética', 'sinaletica', 'vinil', 'estampagem']),
    ('Advogados e solicitadores', 'advogados-solicitadores', 'servicos', 'LegalService',
      array['advogado', 'advogada', 'advogados', 'advocacia', 'solicitador', 'solicitadora', 'solicitadores', 'jurídico', 'juridico', 'apoio jurídico', 'apoio juridico', 'notário', 'notario']),
    ('Seguros', 'seguros', 'imobiliario-financas', 'InsuranceAgency',
      array['seguro', 'seguros', 'seguradora', 'mediador de seguros', 'mediação de seguros', 'mediacao de seguros', 'seguro automóvel', 'seguro automovel', 'seguro de saúde', 'seguro de saude', 'seguro de vida']),
    ('Contabilidade', 'contabilidade', 'imobiliario-financas', 'AccountingService',
      array['contabilidade', 'contabilista', 'contabilistas', 'fiscalidade', 'irs', 'irc', 'impostos', 'gabinete de contabilidade']),
    ('Tatuagens e piercings', 'tatuagens-piercings', 'beleza-bem-estar', 'TattooParlor',
      array['tatuagem', 'tatuagens', 'tatuador', 'tatuadora', 'tattoo', 'tattoos', 'piercing', 'piercings']),
    ('Escolas de condução', 'escolas-conducao', 'educacao-formacao', null,
      array['escola de condução', 'escola de conducao', 'escolas de condução', 'escolas de conducao', 'carta de condução', 'carta de conducao', 'tirar a carta', 'código da estrada', 'codigo da estrada', 'aulas de condução', 'aulas de conducao']),
    ('Escolas de música e dança', 'escolas-musica-danca', 'educacao-formacao', null,
      array['escola de música', 'escola de musica', 'aulas de música', 'aulas de musica', 'conservatório', 'conservatorio', 'piano', 'guitarra', 'escola de dança', 'escola de danca', 'aulas de dança', 'aulas de danca', 'ballet']),
    ('Clubes e modalidades', 'clubes-modalidades', 'desporto', 'SportsActivityLocation',
      array['clube', 'clubes', 'clube desportivo', 'padel', 'ténis', 'artes marciais', 'judo', 'karaté', 'karate', 'jiu-jitsu', 'krav maga', 'futebol', 'basquetebol', 'natação', 'natacao']),
    ('Informática e telemóveis', 'informatica-telemoveis', 'tecnologia', null,
      array['informática', 'informatica', 'computador', 'computadores', 'portáteis', 'portateis', 'telemóvel', 'telemovel', 'telemóveis', 'telemoveis', 'iphone', 'reparação de computadores', 'reparacao de computadores', 'reparação de telemóveis', 'reparacao de telemoveis', 'assistência técnica', 'assistencia tecnica'])
) as seed(name, slug, sector_slug, schema_org_type, search_terms)
join public.business_sectors on business_sectors.slug = seed.sector_slug
on conflict (slug) do nothing;

-- Só muda cada ficha se ainda estiver na categoria antiga.
with moves(business_slug, old_slug, new_slug) as (
  values
    ('haudilar-montijo', 'lojas-especializadas', 'moveis-decoracao'),
    ('kilomat-montijo', 'lojas-especializadas', 'materiais-construcao'),
    ('fotoarte-montijo', 'papelarias', 'graficas-publicidade'),
    ('net-rodas-escola-de-conducao-montijo', 'formacao', 'escolas-conducao')
)
update public.businesses
set category_id = new_category.id
from moves
join public.categories as old_category on old_category.slug = moves.old_slug
join public.categories as new_category on new_category.slug = moves.new_slug
where businesses.slug = moves.business_slug
  and businesses.category_id = old_category.id;

-- "Lojas locais" era genérica e nunca teve negócios.
delete from public.categories
where slug = 'lojas-locais'
  and not exists (
    select 1 from public.businesses where businesses.category_id = categories.id
  );
