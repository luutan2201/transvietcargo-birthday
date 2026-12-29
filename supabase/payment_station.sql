-- Nhân sự thanh toán chia theo phòng ban VÀ khu vực (COM: SGN/DAD/HAN, OPS: SGN/HAN).
-- Chạy được nhiều lần. Danh sách cũ (nếu có) được gán tạm vào SGN.
alter table public.payment_staff
  add column if not exists station text not null default 'SGN';

alter table public.payment_staff drop constraint if exists payment_staff_station_check;
alter table public.payment_staff
  add constraint payment_staff_station_check check (station in ('SGN','DAD','HAN'));

-- Kiểm tra: has_station = 1
select count(*) as has_station
from information_schema.columns
where table_schema = 'public' and table_name = 'payment_staff' and column_name = 'station';
