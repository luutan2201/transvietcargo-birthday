import type { Customer } from '../types/entities';

/** Each department appoints at most this many people to choose gifts. */
export const MAX_GIFT_PICKERS = 3;
/** "Chỉnh sửa" requests close this many days before the gift day. */
export const EDIT_LOCK_DAYS = 7;

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s: string) => new Date(`${s}T00:00:00`);

/** Today's date in the browser's time zone, "YYYY-MM-DD". */
export function todayIso(now: Date = new Date()): string {
  return iso(now);
}

export function addDays(dateIso: string, days: number): string {
  const d = parse(dateIso);
  d.setDate(d.getDate() + days);
  return iso(d);
}

/** "2027-01-05" -> "05/01/2027". */
export function formatDmy(dateIso: string): string {
  const [y, m, d] = dateIso.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * The day the gift is handed over: the customer's birthday in the list's
 * year. A Saturday or Sunday birthday moves to the Friday before.
 * Undefined when the customer has no birth date.
 */
export function giftDate(c: Pick<Customer, 'birthDate' | 'year'>): string | undefined {
  if (!c.birthDate) return undefined;
  const [, m, d] = c.birthDate.split('-').map(Number);
  const day = new Date(c.year, m - 1, d);
  const w = day.getDay();
  if (w === 6) day.setDate(day.getDate() - 1);
  else if (w === 0) day.setDate(day.getDate() - 2);
  return iso(day);
}

/** Last day a "Chỉnh sửa" request can be sent (7 days before the gift day). */
export function editDeadline(c: Pick<Customer, 'birthDate' | 'year'>): string | undefined {
  const g = giftDate(c);
  return g ? addDays(g, -EDIT_LOCK_DAYS) : undefined;
}

export function isEditOpen(c: Pick<Customer, 'birthDate' | 'year'>, today: string): boolean {
  const last = editDeadline(c);
  return !last || today <= last;
}

/** The period in which departments choose next year's gifts. Both ends inclusive. */
export interface GiftWindow { from: string; to: string }

export function isWindowOpen(w: GiftWindow, today: string): boolean {
  return today >= w.from && today <= w.to;
}

/** Whole days from `today` to the end of the window (negative once it has closed). */
export function windowDaysLeft(w: GiftWindow, today: string): number {
  return Math.round((parse(w.to).getTime() - parse(today).getTime()) / 86400000);
}
