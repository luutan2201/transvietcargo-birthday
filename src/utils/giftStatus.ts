import type { Customer } from '../types/entities';

export type StatusTone = 'ok' | 'warn' | 'info' | 'bad' | 'muted';
export interface GiftStatus { label: string; tone: StatusTone }

/** Where a customer's greeting stands, for dashboards and lists.
 * `hasRealPhoto` = a photo of the purchased gift was uploaded. */
/** True while this customer still needs a gift (a gift visit nobody cancelled). */
export function needsGift(c: Pick<Customer, 'greetingType' | 'giftCancelled'>): boolean {
  return c.greetingType === 'gift_visit' && !c.giftCancelled;
}

/** "COM yêu cầu không tặng" / "OPS yêu cầu không tặng". */
export function cancelNote(c: Pick<Customer, 'department'>): string {
  return `${c.department ?? 'COM'} yêu cầu không tặng`;
}

export function giftStatus(c: Pick<Customer, 'greetingType' | 'ecardSent' | 'giftGiven' | 'giftId' | 'giftCancelled' | 'department'>, hasRealPhoto: boolean): GiftStatus {
  if (c.greetingType === 'gift_visit' && c.giftCancelled && !c.giftGiven) return { label: cancelNote(c), tone: 'muted' };
  if (c.greetingType !== 'gift_visit') {
    return c.ecardSent ? { label: 'eCard đã gửi', tone: 'ok' } : { label: 'eCard chưa gửi', tone: 'warn' };
  }
  if (c.giftGiven) return { label: 'Đã tặng quà', tone: 'ok' };
  if (c.giftId) return hasRealPhoto ? { label: 'Đã mua · có ảnh thực tế', tone: 'info' } : { label: 'Đã chọn quà · chờ mua', tone: 'info' };
  return { label: 'Chưa chọn quà', tone: 'bad' };
}

export interface GiftSummary {
  total: number;
  /** Customers who decided not to give a gift (not counted in the other stages). */
  cancelled: number;
  noGift: number;
  chosenWaiting: number;
  bought: number;
  given: number;
  withPhoto: number;
}

/** Counts for the gift (gift_visit) customers among `customers`. */
export function summarizeGifts(customers: Customer[], photoCustomerIds: Set<string>): GiftSummary {
  const all = customers.filter((c) => c.greetingType === 'gift_visit');
  const gifts = all.filter((c) => !c.giftCancelled || c.giftGiven);
  const s: GiftSummary = { total: gifts.length, cancelled: all.length - gifts.length, noGift: 0, chosenWaiting: 0, bought: 0, given: 0, withPhoto: 0 };
  for (const c of gifts) {
    const photo = photoCustomerIds.has(c.id);
    if (photo) s.withPhoto++;
    if (c.giftGiven) s.given++;
    else if (!c.giftId) s.noGift++;
    else if (photo) s.bought++;
    else s.chosenWaiting++;
  }
  return s;
}

/** A customer counts as finished when the eCard is sent and, for gift visits, the gift was given. */
export function isFinished(c: Customer): boolean {
  return c.ecardSent && (!needsGift(c) || c.giftGiven);
}
