import { describe, expect, it } from 'vitest';
import { addDays, editDeadline, giftDate, isEditOpen, isWindowOpen, windowDaysLeft } from './giftRules';

const c = (birthDate: string, year = 2027) => ({ birthDate, year });

describe('gift date and the 7-day edit rule', () => {
  it('uses the birthday in the list year', () => {
    expect(giftDate(c('1990-01-19'))).toBe('2027-01-19'); // a Tuesday
  });
  it('moves a Saturday or Sunday birthday to the Friday before', () => {
    expect(giftDate(c('1990-01-02'))).toBe('2027-01-01'); // Saturday
    expect(giftDate(c('1990-01-03'))).toBe('2027-01-01'); // Sunday
  });
  it('has no gift date without a birth date', () => {
    expect(giftDate({ birthDate: undefined, year: 2027 })).toBeUndefined();
  });
  it('closes edits 7 days before the gift day', () => {
    expect(editDeadline(c('1990-01-19'))).toBe('2027-01-12');
    expect(isEditOpen(c('1990-01-19'), '2027-01-12')).toBe(true);
    expect(isEditOpen(c('1990-01-19'), '2027-01-13')).toBe(false);
    expect(isEditOpen(c('1990-01-01'), '2026-12-29')).toBe(false);
  });
  it('never locks a customer with no birth date', () => {
    expect(isEditOpen({ birthDate: undefined, year: 2027 }, '2027-06-01')).toBe(true);
  });
  it('adds days across month ends', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });
});

describe('gift window', () => {
  const w = { from: '2026-11-01', to: '2026-12-31' };
  it('is open from the first to the last day, inclusive', () => {
    expect(isWindowOpen(w, '2026-10-31')).toBe(false);
    expect(isWindowOpen(w, '2026-11-01')).toBe(true);
    expect(isWindowOpen(w, '2026-12-31')).toBe(true);
    expect(isWindowOpen(w, '2027-01-01')).toBe(false);
  });
  it('counts the days left', () => {
    expect(windowDaysLeft(w, '2026-12-29')).toBe(2);
    expect(windowDaysLeft(w, '2027-01-02')).toBe(-2);
  });
});
