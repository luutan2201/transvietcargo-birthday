import { describe, it, expect } from 'vitest';
import { pickDefaultYear } from './useCustomerYear';

describe('pickDefaultYear', () => {
  it('prefers next year in December when it exists', () => {
    expect(pickDefaultYear([2027, 2026], new Date(2026, 11, 30))).toBe(2027);
  });
  it('keeps the current year when next year has no list', () => {
    expect(pickDefaultYear([2026], new Date(2026, 11, 30))).toBe(2026);
  });
  it('keeps the current year earlier in the year', () => {
    expect(pickDefaultYear([2027, 2026], new Date(2026, 5, 1))).toBe(2026);
  });
});
