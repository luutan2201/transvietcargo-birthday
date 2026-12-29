import { describe, expect, it } from 'vitest';
import { CUSTOMER_FIELDS, displayFieldValue, getFieldDef, splitName } from './customerFields';
import type { Customer } from '../types/entities';

const base = { id: '1', fullName: 'Lê Long Phụng', firstName: 'Phụng', lastName: 'Lê Long', gender: 'female', email: 'a@b.vn', birthDate: '2027-01-01', greetingType: 'gift_visit', station: 'SGN', department: 'COM', giftBudget: 2000000 } as Customer;

describe('customer fields', () => {
  it('splits Vietnamese names (last word is the first name)', () => {
    expect(splitName('Lê Long Phụng')).toEqual({ firstName: 'Phụng', lastName: 'Lê Long' });
    expect(splitName('Thủy')).toEqual({ firstName: 'Thủy', lastName: '' });
  });
  it('updates first/last name together with the full name', () => {
    expect(getFieldDef('fullName')!.toPatch('Nguyễn Văn A')).toMatchObject({ fullName: 'Nguyễn Văn A', firstName: 'A', lastName: 'Nguyễn Văn' });
    expect(() => getFieldDef('fullName')!.toPatch('  ')).toThrow();
  });
  it('validates email, link, date and budget', () => {
    expect(() => getFieldDef('email')!.toPatch('abc')).toThrow();
    expect(getFieldDef('email')!.toPatch(' x@y.vn ')).toEqual({ email: 'x@y.vn' });
    expect(() => getFieldDef('giftLink')!.toPatch('javascript:alert(1)')).toThrow();
    expect(getFieldDef('giftLink')!.toPatch('shopee.vn/abc')).toEqual({ giftLink: 'https://shopee.vn/abc' });
    expect(() => getFieldDef('birthDate')!.toPatch('01/01/2027')).toThrow();
    expect(getFieldDef('giftBudget')!.toPatch('2.500.000')).toEqual({ giftBudget: 2500000 });
    expect(() => getFieldDef('giftBudget')!.toPatch('')).toThrow();
  });
  it('reads values back as the raw strings the editor and requests use', () => {
    expect(getFieldDef('giftBudget')!.read(base)).toBe('2000000');
    expect(getFieldDef('department')!.read({ ...base, department: undefined })).toBe('COM');
  });
  it('shows readable values', () => {
    expect(displayFieldValue(getFieldDef('gender')!, 'female')).toBe('Nữ');
    expect(displayFieldValue(getFieldDef('birthDate')!, '2027-01-01')).toBe('01/01/2027');
    expect(displayFieldValue(getFieldDef('giftBudget')!, '2000000')).toBe((2000000).toLocaleString('vi-VN'));
    expect(displayFieldValue(getFieldDef('pic')!, '')).toBe('(trống)');
  });
  it('has unique keys', () => {
    expect(new Set(CUSTOMER_FIELDS.map((f) => f.key)).size).toBe(CUSTOMER_FIELDS.length);
  });
});
