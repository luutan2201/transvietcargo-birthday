-- =====================================================================
-- Roles update: MKT / Admin (HR) / Manager COM-OPS / Staff
-- Paste into Supabase Dashboard -> SQL Editor -> Run. Safe to re-run.
--
-- Database role values:
--   'admin'   = MKT (kept as 'admin' so the existing SQL functions and
--               Edge Functions that check role = 'admin' keep working)
--   'hr'      = Admin (Hành chính nhân sự)
--   'manager' = Manager COM / OPS (needs department)
--   'staff'   = Staff (needs department; pic = code shown on customers)
-- =====================================================================

alter table public.profiles add column if not exists department text;
alter table public.profiles add column if not exists pic text;

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles drop constraint if exists profiles_department_check;

-- Old read-only 'user' accounts become Staff (COM by default; change the
-- department / PIC afterwards on the Tài khoản page).
update public.profiles set role = 'staff', department = coalesce(department, 'COM') where role = 'user';

-- Old 'manager' accounts (no department) could edit everything: they
-- become MKT so nobody loses access. Re-assign them on the Tài khoản page
-- if some of them should be Manager COM / OPS instead.
update public.profiles set role = 'admin' where role = 'manager' and department is null;

alter table public.profiles add constraint profiles_role_check
  check (role in ('admin', 'hr', 'manager', 'staff'));
alter table public.profiles add constraint profiles_department_check
  check (department is null or department in ('COM', 'OPS'));

-- Result: one row per account, to double-check the migration.
select email, display_name, role, department, pic from public.profiles order by role, email;
