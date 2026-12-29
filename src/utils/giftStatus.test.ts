import { describe, expect, it } from 'vitest';
import { giftStatus, summarizeGifts, isFinished } from './giftStatus';
import type { Customer } from '../types/entities';

const c = (o: Partial<Customer>) => ({ id: 'x', greetingType: 'gift_visit', ecardSent: false, giftGiven: false, ...o }) as Customer;

describe('giftStatus', () => {
  it('walks a gift through its stages', () => {
    expect(giftStatus(c({}), false).label).toBe('Chưa chọn quà');
    expect(giftStatus(c({ giftId: 'g' }), false).label).toBe('Đã chọn quà · chờ mua');
    expect(giftStatus(c({ giftId: 'g' }), true).label).toBe('Có ảnh thực tế · chờ Hoàn thành');
    expect(giftStatus(c({ giftId: 'g', giftGiven: true }), true).label).toBe('Hoàn thành');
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
    expect(s).toEqual({ total: 4, cancelled: 0, noGift: 1, chosenWaiting: 1, bought: 1, given: 1, withPhoto: 2 });
    expect(s.noGift + s.chosenWaiting + s.bought + s.given).toBe(s.total);
  });
  it('a cancelled gift is struck out, labelled by department and left out of the stages', () => {
    const cancelled = c({ id: '6', giftCancelled: true, department: 'OPS' });
    expect(giftStatus(cancelled, false)).toEqual({ label: 'OPS yêu cầu không tặng', tone: 'muted' });
    expect(giftStatus(c({ giftCancelled: true }), false).label).toBe('COM yêu cầu không tặng');
    const s = summarizeGifts([c({ id: '1' }), cancelled], new Set());
    expect(s.total).toBe(1);
    expect(s.cancelled).toBe(1);
  });
  it('a cancelled gift no longer blocks "finished"', () => {
    expect(isFinished(c({ ecardSent: true, giftCancelled: true }))).toBe(true);
    expect(isFinished(c({ ecardSent: false, giftCancelled: true }))).toBe(true);
  });
  it('finished: a gift visit once Hoàn thành (eCard does not matter), an eCard customer once the eCard is sent', () => {
    expect(isFinished(c({ ecardSent: true }))).toBe(false);
    expect(isFinished(c({ giftGiven: true }))).toBe(true);
    expect(isFinished(c({ greetingType: 'ecard_only', ecardSent: true }))).toBe(true);
  });
});
