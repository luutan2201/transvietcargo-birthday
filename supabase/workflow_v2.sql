-- =====================================================================
-- Workflow v2 (theo yêu cầu chi tiết của sếp):
--   * Vai trò BOD (chỉ xem)
--   * Người chọn quà của từng phòng ban (tối đa 3 người mỗi phòng ban)
--   * Yêu cầu "Chỉnh sửa" gửi MKT: Mới gửi -> Đang xử lý -> Đã hoàn thành
--   * Góp ý sau khi tặng quà
--   * Nhân sự thanh toán (tối thiểu 2 người mỗi phòng ban, nằm ngoài bảng khách)
--   * Thời hạn chọn quà (mặc định 01/11 - 31/12/2026 cho năm 2027)
--   * Khách không tặng quà, ngày nhận hàng, loại quà "Nến thơm"
-- Paste into Supabase Dashboard -> SQL Editor -> Run. Safe to re-run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- profiles: role BOD + cờ "người chọn quà"
-- ---------------------------------------------------------------------
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin', 'hr', 'manager', 'staff', 'bod'));

alter table public.profiles add column if not exists gift_picker boolean not null default false;

-- Mỗi phòng ban chỉ được chỉ định tối đa 3 người chọn quà.
create or replace function public.enforce_gift_picker_limit() returns trigger
language plpgsql as $$
begin
  if new.gift_picker and new.department is not null and (
    select count(*) from public.profiles p
    where p.gift_picker and p.department = new.department and p.id <> new.id
  ) >= 3 then
    raise exception 'Phòng ban % đã đủ 3 người chọn quà', new.department;
  end if;
  return new;
end $$;

drop trigger if exists gift_picker_limit on public.profiles;
create trigger gift_picker_limit
  before insert or update of gift_picker, department on public.profiles
  for each row execute function public.enforce_gift_picker_limit();

-- ---------------------------------------------------------------------
-- customers: không tặng quà, ngày nhận hàng tại công ty
-- ---------------------------------------------------------------------
alter table public.customers add column if not exists gift_cancelled boolean not null default false;
alter table public.customers add column if not exists gift_cancel_reason text;
alter table public.customers add column if not exists gift_receive_date date;

-- ---------------------------------------------------------------------
-- gift_catalog: thêm loại "Nến thơm"
-- ---------------------------------------------------------------------
alter table public.gift_catalog drop constraint if exists gift_catalog_category_check;
alter table public.gift_catalog add constraint gift_catalog_category_check
  check (category in ('Lan','Hoa cắm','Giỏ trái cây','Bánh kem','Caravat','Rượu','Nến thơm','Khác'));

-- ---------------------------------------------------------------------
-- change_requests — yêu cầu "Chỉnh sửa" gửi MKT
-- ---------------------------------------------------------------------
create table if not exists public.change_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  customer_name text not null,
  department text not null default 'COM' check (department in ('COM','OPS')),
  type text not null check (type in ('info','recipient','gift','staff','cancel','other')),
  field text,
  new_value text,
  gift_id uuid references public.gift_catalog(id) on delete set null,
  detail text not null default '',
  requested_by uuid,
  requested_by_name text not null default '',
  status text not null default 'new' check (status in ('new','processing','done')),
  handled_by_name text,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists change_requests_status_idx on public.change_requests (status, department);
create index if not exists change_requests_customer_idx on public.change_requests (customer_id);

-- ---------------------------------------------------------------------
-- gift_feedback — Góp ý sau khi tặng quà
-- ---------------------------------------------------------------------
create table if not exists public.gift_feedback (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  by_name text not null default '',
  likes text not null default '',
  dislikes text not null default '',
  next_gift text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists gift_feedback_customer_idx on public.gift_feedback (customer_id);

-- ---------------------------------------------------------------------
-- payment_staff — nhân sự phụ trách thanh toán (tối thiểu 2 người mỗi phòng ban)
-- ---------------------------------------------------------------------
create table if not exists public.payment_staff (
  id uuid primary key default gen_random_uuid(),
  department text not null check (department in ('COM','OPS')),
  name text not null,
  phone text not null default '',
  role text not null default 'Dự phòng' check (role in ('Chính','Dự phòng')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- app_settings — thời hạn chọn quà
-- ---------------------------------------------------------------------
create table if not exists public.app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
insert into public.app_settings (key, value) values
  ('gift_window_from', '2026-11-01'),
  ('gift_window_to', '2026-12-31')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Row Level Security (cùng mô hình các bảng khác)
-- ---------------------------------------------------------------------
alter table public.change_requests enable row level security;
alter table public.gift_feedback enable row level security;
alter table public.payment_staff enable row level security;
alter table public.app_settings enable row level security;

drop policy if exists "authenticated_all" on public.change_requests;
create policy "authenticated_all" on public.change_requests for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

drop policy if exists "authenticated_all" on public.gift_feedback;
create policy "authenticated_all" on public.gift_feedback for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

drop policy if exists "authenticated_all" on public.payment_staff;
create policy "authenticated_all" on public.payment_staff for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

drop policy if exists "authenticated_all" on public.app_settings;
create policy "authenticated_all" on public.app_settings for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- ---------------------------------------------------------------------
-- Kiểm tra: new_tables = 4, new_columns = 4
-- ---------------------------------------------------------------------
select
  (select count(*) from information_schema.tables
    where table_schema = 'public'
      and table_name in ('change_requests', 'gift_feedback', 'payment_staff', 'app_settings')) as new_tables,
  (select count(*) from information_schema.columns
    where table_schema = 'public'
      and ((table_name = 'profiles' and column_name = 'gift_picker')
        or (table_name = 'customers' and column_name in ('gift_cancelled', 'gift_cancel_reason', 'gift_receive_date')))) as new_columns;
