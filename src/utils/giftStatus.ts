import type { Customer } from '../types/entities';

export type StatusTone = 'ok' | 'warn' | 'info' | 'bad';
export interface GiftStatus { label: string; tone: StatusTone }

/** Where a customer's greeting stands, for dashboards and lists.
 * `hasRealPhoto` = a photo of the purchased gift was uploaded. */
export function giftStatus(c: Pick<Customer, 'greetingType' | 'ecardSent' | 'giftGiven' | 'giftId'>, hasRealPhoto: boolean): GiftStatus {
  if (c.greetingType !== 'gift_visit') {
    return c.ecardSent ? { label: 'eCard đã gửi', tone: 'ok' } : { label: 'eCard chưa gửi', tone: 'warn' };
  }
  if (c.giftGiven) return { label: 'Đã tặng quà', tone: 'ok' };
  if (c.giftId) return hasRealPhoto ? { label: 'Đã mua · có ảnh thực tế', tone: 'info' } : { label: 'Đã chọn quà · chờ mua', tone: 'info' };
  return { label: 'Chưa chọn quà', tone: 'bad' };
}

export interface GiftSummary {
  total: number;
  noGift: number;
  chosenWaiting: number;
  bought: number;
  given: number;
  withPhoto: number;
}

/** Counts for the gift (gift_visit) customers among `customers`. */
export function summarizeGifts(customers: Customer[], photoCustomerIds: Set<string>): GiftSummary {
  const gifts = customers.filter((c) => c.greetingType === 'gift_visit');
  const s: GiftSummary = { total: gifts.length, noGift: 0, chosenWaiting: 0, bought: 0, given: 0, withPhoto: 0 };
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
  return c.ecardSent && (c.greetingType !== 'gift_visit' || c.giftGiven);
}
