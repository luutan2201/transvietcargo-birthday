-- =====================================================================
-- Gift catalog, edit requests, customer detail fields
-- Paste into Supabase Dashboard -> SQL Editor -> Run. Safe to re-run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- gift_catalog — sample gifts (name, price, supplier, region, images)
-- managed on the "Quản lý quà tặng" page.
-- ---------------------------------------------------------------------
create table if not exists public.gift_catalog (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null check (category in ('Lan','Hoa cắm','Giỏ trái cây','Bánh kem','Caravat','Rượu','Khác')),
  price numeric not null default 0,
  supplier text not null default '',
  region text not null default 'SGN' check (region in ('SGN','DAD','HAN')),
  image_paths text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- customers: Manager phụ trách, người thanh toán, quà đã chọn từ kho
-- ---------------------------------------------------------------------
alter table public.customers add column if not exists manager text;
alter table public.customers add column if not exists payer text;
alter table public.customers add column if not exists gift_id uuid references public.gift_catalog(id) on delete set null;

-- ---------------------------------------------------------------------
-- edit_requests — changes Staff propose; the department's Manager (or
-- MKT) approves or rejects them.
-- ---------------------------------------------------------------------
create table if not exists public.edit_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) on delete cascade,
  customer_name text not null,
  department text not null default 'COM' check (department in ('COM','OPS')),
  field text not null,
  field_label text not null,
  old_value text not null default '',
  new_value text not null default '',
  old_display text not null default '',
  new_display text not null default '',
  reason text not null default '',
  requested_by uuid,
  requested_by_name text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  resolved_by_name text,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists edit_requests_status_idx on public.edit_requests (status, department);
create index if not exists edit_requests_customer_idx on public.edit_requests (customer_id);

-- ---------------------------------------------------------------------
-- Row Level Security (same model as the other tables: every logged-in
-- team member; role rules are enforced in the app).
-- ---------------------------------------------------------------------
alter table public.gift_catalog enable row level security;
alter table public.edit_requests enable row level security;

drop policy if exists "authenticated_all" on public.gift_catalog;
create policy "authenticated_all" on public.gift_catalog for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

drop policy if exists "authenticated_all" on public.edit_requests;
create policy "authenticated_all" on public.edit_requests for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- ---------------------------------------------------------------------
-- Storage bucket for the catalog's sample images (public read).
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('gift-catalog', 'gift-catalog', true)
on conflict (id) do nothing;

drop policy if exists "gift_catalog_read" on storage.objects;
create policy "gift_catalog_read" on storage.objects for select using (bucket_id = 'gift-catalog');

drop policy if exists "gift_catalog_write" on storage.objects;
create policy "gift_catalog_write" on storage.objects for insert with check (bucket_id = 'gift-catalog' and auth.role() = 'authenticated');

drop policy if exists "gift_catalog_delete" on storage.objects;
create policy "gift_catalog_delete" on storage.objects for delete using (bucket_id = 'gift-catalog' and auth.role() = 'authenticated');

-- Kiểm tra: phải thấy 3 bảng/cột mới.
select
  (select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('gift_catalog','edit_requests')) as new_tables,
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'customers' and column_name in ('manager','payer','gift_id')) as new_customer_columns;
