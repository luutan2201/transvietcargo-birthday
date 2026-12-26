-- Thêm cột Department (COM / OPS) cho khách hàng.
alter table public.customers add column if not exists department text not null default 'COM';
alter table public.customers drop constraint if exists customers_department_check;
alter table public.customers add constraint customers_department_check check (department in ('COM','OPS'));

-- 10 khách SGN vừa bổ sung (email tạm) thuộc team OPS.
update public.customers set department = 'OPS'
where year = 2027 and email like 'chua-co-email-%@transviet.local';
