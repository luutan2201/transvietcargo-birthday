-- =====================================================================
-- "Không tặng quà": khách giữa năm quyết định không tặng nữa.
-- Paste into Supabase Dashboard -> SQL Editor -> Run. Safe to re-run.
-- =====================================================================
alter table public.customers add column if not exists gift_cancelled boolean not null default false;
alter table public.customers add column if not exists gift_cancel_reason text;

-- Kiểm tra: phải thấy 2 cột mới.
select count(*) as new_columns
from information_schema.columns
where table_schema = 'public' and table_name = 'customers'
  and column_name in ('gift_cancelled', 'gift_cancel_reason');
