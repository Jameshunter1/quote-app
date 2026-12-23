-- SiteProof v1 schema: jobs, quotes, change orders, photos, and contractor settings.
-- Apply in the Supabase SQL editor or with the Supabase CLI.

create extension if not exists "pgcrypto";

create table if not exists public.jobs (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  client_name text not null,
  client_phone text not null default '',
  client_email text not null default '',
  site_address text not null default '',
  notes text not null default '',
  hst_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.job_photos (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  remote_path text,
  caption text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.price_items (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  unit text not null,
  default_rate_cents integer not null,
  category text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quotes (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id uuid not null unique references public.jobs (id) on delete cascade,
  hst_enabled boolean not null default true,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quote_line_items (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  quote_id uuid not null references public.quotes (id) on delete cascade,
  price_item_id uuid,
  name text not null,
  unit text not null,
  quantity numeric not null,
  unit_price_cents integer not null,
  sort_order integer not null default 0
);

create table if not exists public.change_orders (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  title text not null,
  description text not null default '',
  price_delta_cents integer not null default 0,
  status text not null default 'draft' check (status in ('draft', 'signed')),
  locked boolean not null default false,
  customer_name text,
  signature_svg text,
  signed_at_utc timestamptz,
  signed_at_local text,
  content_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.change_order_photos (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  change_order_id uuid not null references public.change_orders (id) on delete cascade,
  remote_path text,
  created_at timestamptz not null default now()
);

create table if not exists public.contractor_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  company_name text not null default '',
  contractor_name text not null default '',
  contractor_phone text not null default '',
  default_hst_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.jobs enable row level security;
alter table public.job_photos enable row level security;
alter table public.price_items enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_line_items enable row level security;
alter table public.change_orders enable row level security;
alter table public.change_order_photos enable row level security;
alter table public.contractor_settings enable row level security;

create policy "jobs_owner" on public.jobs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "job_photos_owner" on public.job_photos
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "price_items_owner" on public.price_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "quotes_owner" on public.quotes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "quote_line_items_owner" on public.quote_line_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "change_orders_owner" on public.change_orders
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "change_order_photos_owner" on public.change_order_photos
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "contractor_settings_owner" on public.contractor_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Signed change orders are tamper-evident: once locked, proof fields cannot change.
create or replace function public.prevent_locked_change_order_edits()
returns trigger
language plpgsql
as $$
begin
  if old.locked then
    if new.title is distinct from old.title
      or new.description is distinct from old.description
      or new.price_delta_cents is distinct from old.price_delta_cents
      or new.customer_name is distinct from old.customer_name
      or new.signature_svg is distinct from old.signature_svg
      or new.signed_at_utc is distinct from old.signed_at_utc
      or new.signed_at_local is distinct from old.signed_at_local
      or new.content_hash is distinct from old.content_hash
      or new.status is distinct from old.status
      or new.locked is distinct from old.locked then
      raise exception 'Signed change orders are locked';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists change_orders_locked_guard on public.change_orders;
create trigger change_orders_locked_guard
before update on public.change_orders
for each row execute function public.prevent_locked_change_order_edits();

insert into storage.buckets (id, name, public)
values
  ('job-photos', 'job-photos', false),
  ('signatures', 'signatures', false),
  ('pdf-records', 'pdf-records', false)
on conflict (id) do nothing;

create policy "job_photos_storage_owner"
on storage.objects for all
using (bucket_id = 'job-photos' and auth.uid()::text = (storage.foldername(name))[1])
with check (bucket_id = 'job-photos' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "signatures_storage_owner"
on storage.objects for all
using (bucket_id = 'signatures' and auth.uid()::text = (storage.foldername(name))[1])
with check (bucket_id = 'signatures' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "pdf_records_storage_owner"
on storage.objects for all
using (bucket_id = 'pdf-records' and auth.uid()::text = (storage.foldername(name))[1])
with check (bucket_id = 'pdf-records' and auth.uid()::text = (storage.foldername(name))[1]);
