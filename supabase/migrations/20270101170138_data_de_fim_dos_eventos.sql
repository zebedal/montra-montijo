-- Último dia do evento: igual a event_date nos eventos de um só dia.
-- Os que já existem começam assim, e a próxima importação da agenda corrige-os.
alter table public.events add column event_end_date timestamptz;
update public.events set event_end_date = event_date;

-- Preenche a data quando falta, para o código anterior a esta coluna continuar a
-- importar eventos antes da publicação ou se esta for revertida.
create function public.set_event_end_date() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.event_end_date := greatest(new.event_end_date, new.event_date);
  return new;
end;
$$;
create trigger events_set_end_date before insert or update on public.events
  for each row execute function public.set_event_end_date();

alter table public.events
  alter column event_end_date set not null,
  add constraint events_end_after_start check (event_end_date >= event_date);
