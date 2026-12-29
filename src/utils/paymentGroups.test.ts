import { describe, expect, it } from 'vitest';
import { PAYMENT_GROUPS, PAYMENT_STATIONS, forGroup } from './paymentGroups';
import type { PaymentStaff } from '../types/entities';

describe('payment groups', () => {
  it('COM has SGN/DAD/HAN and OPS has SGN/HAN', () => {
    expect(PAYMENT_STATIONS.COM).toEqual(['SGN', 'DAD', 'HAN']);
    expect(PAYMENT_STATIONS.OPS).toEqual(['SGN', 'HAN']);
    expect(PAYMENT_GROUPS).toHaveLength(5);
  });
  it('filters by department and station', () => {
    const l = [{ department: 'COM', station: 'SGN' }, { department: 'COM', station: 'DAD' }, { department: 'OPS', station: 'SGN' }] as PaymentStaff[];
    expect(forGroup(l, 'COM', 'SGN')).toHaveLength(1);
    expect(forGroup(l, 'OPS', 'HAN')).toHaveLength(0);
  });
});
