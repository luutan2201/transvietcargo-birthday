import { useEffect, useState } from 'react';
import type { Customer } from '../types/entities';
import { customerService, currentRealYear } from '../services/customer/customerService';

/** Pure: which year's list the generators should open on. In Nov/Dec the
 * upcoming year is preferred when it already exists (prep emails/cards ahead). */
export function pickDefaultYear(years: number[], now = new Date()): number {
  const cur = now.getFullYear();
  if (now.getMonth() >= 10 && years.includes(cur + 1)) return cur + 1;
  return cur;
}

/** Customers of a selectable year + the list of years that have data. */
export function useCustomerYear() {
  const [years, setYears] = useState<number[]>([]);
  const [year, setYear] = useState<number>(currentRealYear());
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [yearReady, setYearReady] = useState(false);

  useEffect(() => {
    customerService.listYears().then((ys) => {
      setYears(ys);
      setYear(pickDefaultYear(ys));
      setYearReady(true);
    }).catch(() => setYearReady(true));
  }, []);

  useEffect(() => {
    if (!yearReady) return;
    customerService.list({ pageSize: 1000, year }).then((r) => setCustomers(r.items));
  }, [year, yearReady]);

  const yearOptions = years.includes(year) ? years : [year, ...years];
  return { year, setYear, yearOptions, customers };
}
