-- Signed quotes use the same proof fields and lock rules as signed change orders.

alter table public.quotes
  add column if not exists status text not null default 'draft',
  add column if not exists locked boolean not null default false,
  add column if not exists customer_name text,
  add column if not exists signature_svg text,
  add column if not exists signed_at_utc timestamptz,
  add column if not exists signed_at_local text,
  add column if not exists content_hash text;

alter table public.quotes
  drop constraint if exists quotes_status_check;

alter table public.quotes
  add constraint quotes_status_check check (status in ('draft', 'signed'));

create or replace function public.prevent_locked_quote_edits()
returns trigger
language plpgsql
as $$
begin
  if old.locked then
    if new.hst_enabled is distinct from old.hst_enabled
      or new.notes is distinct from old.notes
      or new.customer_name is distinct from old.customer_name
      or new.signature_svg is distinct from old.signature_svg
      or new.signed_at_utc is distinct from old.signed_at_utc
      or new.signed_at_local is distinct from old.signed_at_local
      or new.content_hash is distinct from old.content_hash
      or new.status is distinct from old.status
      or new.locked is distinct from old.locked then
      raise exception 'Signed quotes are locked';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists quotes_locked_guard on public.quotes;
create trigger quotes_locked_guard
before update on public.quotes
for each row execute function public.prevent_locked_quote_edits();
