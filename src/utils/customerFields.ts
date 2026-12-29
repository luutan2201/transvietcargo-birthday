import type { Customer } from '../types/entities';
import { ValidationError } from '../data/errors';
import { normalizeExternalUrl } from './url';

/**
 * The customer fields that can be edited from the detail panel, either
 * directly (MKT / the department's Manager) or as an edit request
 * (Staff). One definition drives the editor, the request list and the
 * code that applies an approved request, so they can never disagree.
 *
 * `raw` is the string form of a value (what an <input> holds and what an
 * edit request stores); `toPatch(raw)` turns it into a customer update
 * and throws ValidationError for values that are not acceptable.
 */
export type FieldKind = 'text' | 'email' | 'date' | 'number' | 'select';

export interface FieldOption { value: string; label: string }

export interface FieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  options?: FieldOption[];
  /** Part of the "Phụ trách và thanh toán" group — the ones the Manager fills in. */
  managerFills?: boolean;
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
  text('position', 'Chức vụ'),
  text('company', 'Công ty'),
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
    key: 'birthDate', label: 'Sinh nhật', kind: 'date',
    read: (c) => c.birthDate ?? '',
    toPatch: (raw) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new ValidationError('Chọn ngày sinh hợp lệ');
      return { birthDate: raw };
    },
  },
  { key: 'station', label: 'Station', kind: 'select', options: STATIONS, read: (c) => c.station, toPatch: (raw) => ({ station: raw as Customer['station'] }) },
  { key: 'department', label: 'Department (COM / OPS)', kind: 'select', options: DEPARTMENTS, read: (c) => c.department ?? 'COM', toPatch: (raw) => ({ department: raw as Customer['department'] }) },
  { key: 'greetingType', label: 'Loại chúc mừng', kind: 'select', options: GREETINGS, read: (c) => c.greetingType, toPatch: (raw) => ({ greetingType: raw as Customer['greetingType'] }) },
  text('pic', 'PIC (nhân viên phụ trách)', { managerFills: true }),
  text('manager', 'Manager phụ trách (quản lý trực tiếp của PIC)', { managerFills: true }),
  text('payer', 'Người thanh toán', { managerFills: true }),
  text('giftSuggestion', 'Ghi chú quà (gợi ý của sales)'),
  {
    key: 'giftBudget', label: 'Ngân sách (VND)', kind: 'number',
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

export const GIFT_CANCEL_OPTIONS: FieldOption[] = [
  { value: 'true', label: 'Không tặng quà' },
  { value: 'false', label: 'Vẫn tặng quà' },
];

// Edited through the "Khách không tặng quà" box in the detail panel, not a text field.
CUSTOMER_FIELDS.push({
  key: 'giftCancelled', label: 'Không tặng quà', kind: 'select', options: GIFT_CANCEL_OPTIONS,
  read: (c) => String(!!c.giftCancelled),
  toPatch: (raw) => ({ giftCancelled: raw === 'true' }),
});

const BY_KEY = new Map(CUSTOMER_FIELDS.map((f) => [f.key, f]));
export const getFieldDef = (key: string): FieldDef | undefined => BY_KEY.get(key);

/** Human-readable form of a raw value, for lists and request cards. */
export function displayFieldValue(def: FieldDef, raw: string): string {
  if (!raw) return '(trống)';
  if (def.options) return def.options.find((o) => o.value === raw)?.label ?? raw;
  if (def.kind === 'date') {
    const [y, m, d] = raw.split('-');
    return `${d}/${m}/${y}`;
  }
  if (def.kind === 'number') return Number(raw).toLocaleString('vi-VN');
  return raw;
}

/** Sections of the detail panel, in display order (giftId is shown by the gift picker). */
export const DETAIL_SECTIONS: Array<{ title: string; keys: string[] }> = [
  { title: 'Thông tin cơ bản', keys: ['fullName', 'gender', 'position', 'company', 'email', 'birthDate'] },
  { title: 'Phân loại', keys: ['station', 'department', 'greetingType'] },
  { title: 'Phụ trách và thanh toán', keys: ['pic', 'manager', 'payer'] },
];
export const GIFT_FIELD_KEYS = ['giftSuggestion', 'giftBudget', 'giftLink'];
