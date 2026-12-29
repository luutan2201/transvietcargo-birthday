import { describe, expect, it } from 'vitest';
import { giftStatus, summarizeGifts, isFinished } from './giftStatus';
import type { Customer } from '../types/entities';

const c = (o: Partial<Customer>) => ({ id: 'x', greetingType: 'gift_visit', ecardSent: false, giftGiven: false, ...o }) as Customer;

describe('giftStatus', () => {
  it('walks a gift through its stages', () => {
    expect(giftStatus(c({}), false).label).toBe('Chưa chọn quà');
    expect(giftStatus(c({ giftId: 'g' }), false).label).toBe('Đã chọn quà · chờ mua');
    expect(giftStatus(c({ giftId: 'g' }), true).label).toBe('Đã mua · có ảnh thực tế');
    expect(giftStatus(c({ giftId: 'g', giftGiven: true }), true).label).toBe('Đã tặng quà');
  });
  it('reports eCard-only customers by eCard state', () => {
    expect(giftStatus(c({ greetingType: 'ecard_only' }), false).tone).toBe('warn');
    expect(giftStatus(c({ greetingType: 'ecard_only', ecardSent: true }), false).tone).toBe('ok');
  });
  it('summarises only gift customers, each in exactly one stage', () => {
    const list = [
      c({ id: '1' }), c({ id: '2', giftId: 'g' }), c({ id: '3', giftId: 'g' }), c({ id: '4', giftId: 'g', giftGiven: true }),
      c({ id: '5', greetingType: 'ecard_only' }),
    ];
    const s = summarizeGifts(list, new Set(['3', '4']));
    expect(s).toEqual({ total: 4, noGift: 1, chosenWaiting: 1, bought: 1, given: 1, withPhoto: 2 });
    expect(s.noGift + s.chosenWaiting + s.bought + s.given).toBe(s.total);
  });
  it('finished means eCard sent and, for gifts, given', () => {
    expect(isFinished(c({ ecardSent: true }))).toBe(false);
    expect(isFinished(c({ ecardSent: true, giftGiven: true }))).toBe(true);
    expect(isFinished(c({ greetingType: 'ecard_only', ecardSent: true }))).toBe(true);
  });
});
