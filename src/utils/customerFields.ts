import type { Customer } from '../types/entities';
import { ValidationError } from '../data/errors';
import { normalizeExternalUrl } from './url';

/**
 * The customer fields that can be edited from the detail panel. MKT edits
 * them directly (Admin only the receive date); everyone else sends a
 * "Chỉnh sửa" request that MKT handles. One definition drives the
 * editor, the request form and the code that applies a finished request,
 * so they can never disagree.
 *
 * `raw` is the string form of a value (what an <input> holds and what a
 * request stores); `toPatch(raw)` turns it into a customer update and
 * throws ValidationError for values that are not acceptable.
 */
export type FieldKind = 'text' | 'email' | 'date' | 'number' | 'select';

export interface FieldOption { value: string; label: string }

export interface FieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  options?: FieldOption[];
  /** Admin (the person who orders gifts) may edit this one directly too. */
  adminEdits?: boolean;
  read(c: Customer): string;
  toPatch(raw: string): Partial<Customer>;
}

export function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return { firstName: parts[parts.length - 1], lastName: parts.slice(0, -1).join(' ') };
}

const text = (key: keyof Customer, label: string, extra: Partial<FieldDef> = {}): FieldDef => ({
  key, label, kind: 'text',
  read: (c) => String((c[key] as string | undefined) ?? ''),
  toPatch: (raw) => ({ [key]: raw.trim() } as Partial<Customer>),
  ...extra,
});

const GENDERS: FieldOption[] = [
  { value: 'male', label: 'Nam' }, { value: 'female', label: 'Nữ' }, { value: 'unknown', label: 'Không rõ' },
];
const STATIONS: FieldOption[] = ['SGN', 'DAD', 'HAN'].map((v) => ({ value: v, label: v }));
const DEPARTMENTS: FieldOption[] = ['COM', 'OPS'].map((v) => ({ value: v, label: v }));
const GREETINGS: FieldOption[] = [
  { value: 'ecard_only', label: 'eCard only (chỉ gửi email)' },
  { value: 'gift_visit', label: 'Gift visit (email + tặng quà)' },
];

export const CUSTOMER_FIELDS: FieldDef[] = [
  {
    key: 'fullName', label: 'Họ và tên', kind: 'text',
    read: (c) => c.fullName,
    toPatch: (raw) => {
      const v = raw.trim();
      if (!v) throw new ValidationError('Họ tên không được để trống');
      return { fullName: v, ...splitName(v) };
    },
  },
  { key: 'gender', label: 'Giới tính', kind: 'select', options: GENDERS, read: (c) => c.gender, toPatch: (raw) => ({ gender: raw as Customer['gender'] }) },
  text('position', 'Chức danh'),
  text('company', 'Tên công ty'),
  {
    key: 'email', label: 'Email', kind: 'email',
    read: (c) => c.email,
    toPatch: (raw) => {
      const v = raw.trim();
      if (!/^\S+@\S+\.\S+$/.test(v)) throw new ValidationError('Email không hợp lệ');
      return { email: v };
    },
  },
  {
    key: 'birthDate', label: 'Ngày sinh (DOB)', kind: 'date',
    read: (c) => c.birthDate ?? '',
    toPatch: (raw) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new ValidationError('Chọn ngày sinh hợp lệ');
      return { birthDate: raw };
    },
  },
  { key: 'station', label: 'Station', kind: 'select', options: STATIONS, read: (c) => c.station, toPatch: (raw) => ({ station: raw as Customer['station'] }) },
  { key: 'department', label: 'Phòng ban (yêu cầu)', kind: 'select', options: DEPARTMENTS, read: (c) => c.department ?? 'COM', toPatch: (raw) => ({ department: raw as Customer['department'] }) },
  { key: 'greetingType', label: 'Loại chúc mừng', kind: 'select', options: GREETINGS, read: (c) => c.greetingType, toPatch: (raw) => ({ greetingType: raw as Customer['greetingType'] }) },
  text('pic', 'NV phụ trách (PIC)'),
  {
    key: 'receiveDate', label: 'Ngày nhận hàng (tại cty)', kind: 'date', adminEdits: true,
    read: (c) => c.receiveDate ?? '',
    toPatch: (raw) => {
      if (!raw) return { receiveDate: '' };
      if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new ValidationError('Chọn ngày nhận hàng hợp lệ');
      return { receiveDate: raw };
    },
  },
  text('giftSuggestion', 'Loại quà'),
  text('notes', 'Ghi chú'),
  {
    key: 'giftBudget', label: 'Giá trị (VND)', kind: 'number',
    read: (c) => (c.giftBudget !== undefined ? String(c.giftBudget) : ''),
    toPatch: (raw) => {
      const n = Number(raw.replace(/[^\d]/g, ''));
      if (!raw.trim() || !Number.isFinite(n)) throw new ValidationError('Nhập ngân sách bằng số');
      return { giftBudget: n };
    },
  },
  {
    key: 'giftLink', label: 'Link quà', kind: 'text',
    read: (c) => c.giftLink ?? '',
    toPatch: (raw) => {
      if (!raw.trim()) return { giftLink: '' };
      const safe = normalizeExternalUrl(raw);
      if (!safe) throw new ValidationError('Link không hợp lệ — hãy dán đường dẫn đầy đủ, ví dụ https://shopee.vn/...');
      return { giftLink: safe };
    },
  },
  {
    // The gift picked from the catalog. Edited through the gift picker,
    // not a text box, but defined here so requests can carry it.
    key: 'giftId', label: 'Quà tặng', kind: 'text',
    read: (c) => c.giftId ?? '',
    toPatch: (raw) => ({ giftId: raw }),
  },
];

const BY_KEY = new Map(CUSTOMER_FIELDS.map((f) => [f.key, f]));
export const getFieldDef = (key: string): FieldDef | undefined => BY_KEY.get(key);

/** Human-readable form of a raw value, for lists and request cards. */
export function displayFieldValue(def: FieldDef, raw: string): string {
  if (!raw) return '(trống)';
  if (def.options) return def.options.find((o) => o.value === raw)?.label ?? raw;
  if (def.kind === 'date') {
    const [y, m, d] = raw.split('-');
    // Birthdays are shown as DD/MM only; the year is not needed.
    return def.key === 'birthDate' ? `${d}/${m}` : `${d}/${m}/${y}`;
  }
  if (def.kind === 'number') return Number(raw).toLocaleString('vi-VN');
  return raw;
}

/** Sections of the detail panel, in display order (giftId is shown by the gift picker). */
export const DETAIL_SECTIONS: Array<{ title: string; keys: string[] }> = [
  { title: 'Thông tin khách hàng', keys: ['fullName', 'gender', 'company', 'birthDate', 'email', 'position'] },
  { title: 'Phụ trách', keys: ['pic', 'department', 'station', 'greetingType'] },
  { title: 'Quà tặng', keys: ['receiveDate', 'giftSuggestion', 'giftBudget', 'notes', 'giftLink'] },
];

/** The fields someone may ask MKT to change with a "Sửa thông tin khách" request. */
export const INFO_REQUEST_FIELDS = ['fullName', 'gender', 'company', 'position', 'email', 'birthDate'];
