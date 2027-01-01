-- O endereço de uma página não muda depois de publicada, para não partir links
-- já partilhados. O site nunca o altera, mas a permissão deixava um dono
-- mudá-lo diretamente na base de dados.
revoke update (slug) on public.businesses from authenticated;
