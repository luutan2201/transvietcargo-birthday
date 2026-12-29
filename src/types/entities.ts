// Core domain entities.
import type { Language } from '../config/constants';

export type Gender = 'male' | 'female' | 'unknown';
/**
 * mkt     — MKT: full access (stored in the DB as 'admin' so older
 *           database functions that check role = 'admin' keep working).
 * hr      — "Admin" (Hành chính nhân sự): views customers, uploads real
 *           gift photos, edits the gift catalog. Cannot edit customers.
 * manager — Manager COM / OPS (see Profile.department): sees their team's
 *           customers; sends "Chỉnh sửa" requests to MKT; may be appointed
 *           as a gift picker.
 * staff   — Sales / OPS staff: sees the customers they are PIC of; sends
 *           "Chỉnh sửa" requests to MKT; may be appointed as a gift picker.
 * bod     — Ban Giám đốc: read-only overview.
 */
export type UserRole = 'mkt' | 'hr' | 'manager' | 'staff' | 'bod';
export type TemplateCategory =
  | 'birthday'
  | 'christmas'
  | 'new_year'
  | 'mid_autumn'
  | 'anniversary'
  | 'promotion'
  | 'thank_you';

/** ecard_only: chỉ gửi email chúc mừng. gift_visit: gửi email + tặng quà trực tiếp. */
export type GreetingType = 'ecard_only' | 'gift_visit';
export type Station = 'SGN' | 'DAD' | 'HAN';
/** Phòng ban phụ trách khách: COM (Commercial/Sales) hoặc OPS (Operations). */
export type Department = 'COM' | 'OPS';

interface BaseEntity {
  id: string;
  createdAt: string; // ISO 8601
  updatedAt: string;
  deletedAt?: string | null;
}

export interface Customer extends BaseEntity {
  /** Which year's list this customer belongs to — see the schema comment
   * on public.customers.year for why this exists. */
  year: number;
  fullName: string;
  firstName: string;
  lastName: string;
  gender: Gender;
  email: string;
  company?: string;
  position?: string;
  title?: string;
  language: Language;
  status: 'active' | 'inactive';
  notes?: string;
  /** ISO date "YYYY-MM-DD". Year may be a placeholder if unknown — month/day is what drives birthday campaigns. */
  birthDate?: string;
  greetingType: GreetingType;
  station: Station;
  /** Only meaningful when greetingType === 'gift_visit'. Sales team edits this after the initial suggestion. */
  giftSuggestion?: string;
  /** Estimated/allocated budget for the gift, in the company's local currency. Only meaningful when greetingType === 'gift_visit'. */
  giftBudget?: number;
  /** Web link to the gift being proposed/planned, so Admin and Sales can look at the same item. Only meaningful for gift_visit customers. */
  giftLink?: string;
  /** Sales team member in charge of this customer — lets Admin coordinate
   * directly with the right person about gift matters. */
  pic?: string;
  /** Phòng ban phụ trách khách này (COM hoặc OPS). Không có giá trị → hiểu là COM. */
  department?: Department;
  /** Manager phụ trách — quản lý trực tiếp của PIC. */
  manager?: string;
  /** Ai thanh toán quà: công ty khách, TransViet… (ghi chú tự do). */
  payer?: string;
  /** Quà đã chọn từ kho quà (gift_catalog). */
  giftId?: string;
  /** Marked true once the eCard/email has been sent for the current campaign cycle. */
  ecardSent: boolean;
  /** Marked true once the physical gift has been delivered. Only relevant for gift_visit customers. */
  giftGiven: boolean;
  /** Khách giữa năm quyết định không tặng quà nữa. The row is shown struck through, noted as "<dept> yêu cầu không tặng". */
  giftCancelled?: boolean;
  giftCancelReason?: string;
  /** ISO date "YYYY-MM-DD": when the gift arrives at the company. */
  receiveDate?: string;
}

export const GIFT_CATEGORIES = ['Lan', 'Hoa cắm', 'Giỏ trái cây', 'Bánh kem', 'Caravat', 'Rượu', 'Nến thơm', 'Khác'] as const;
export type GiftCategory = (typeof GIFT_CATEGORIES)[number];

/** A sample gift in the catalog ("Quản lý quà tặng"). */
export interface GiftCatalogItem {
  id: string;
  name: string;
  category: GiftCategory;
  price: number;
  supplier: string;
  region: Station;
  /** Storage paths in the gift-catalog bucket; the first is the cover. */
  imagePaths: string[];
  createdAt: string;
  updatedAt: string;
}

export type ChangeType = 'info' | 'recipient' | 'gift' | 'staff' | 'cancel' | 'other';
export const CHANGE_TYPE_LABELS: Record<ChangeType, string> = {
  info: 'Sửa thông tin khách',
  recipient: 'Đổi người nhận quà',
  gift: 'Đổi chủng loại / giá trị quà',
  staff: 'Đổi NV phụ trách / nhân sự thanh toán',
  cancel: 'Không tặng quà nữa',
  other: 'Khác',
};
/** new -> processing -> done. MKT moves a request along after receiving it. */
export type ChangeStatus = 'new' | 'processing' | 'done';
export const CHANGE_STATUS_LABELS: Record<ChangeStatus, string> = {
  new: 'Mới gửi',
  processing: 'Đang xử lý',
  done: 'Đã hoàn thành',
};

/** A "Chỉnh sửa" request a Staff/Manager sends to MKT. */
export interface ChangeRequest {
  id: string;
  customerId: string;
  customerName: string;
  department: Department;
  type: ChangeType;
  /** For type 'info': the customer field to change and its new value. */
  field?: string;
  newValue?: string;
  /** For type 'gift': the catalog gift the sender would like. */
  giftId?: string;
  detail: string;
  requestedBy?: string;
  requestedByName: string;
  status: ChangeStatus;
  handledByName?: string;
  resolvedAt?: string;
  createdAt: string;
}

/** "Góp ý" a team member writes after a gift has been given. */
export interface GiftFeedback {
  id: string;
  customerId: string;
  byName: string;
  likes: string;
  dislikes: string;
  nextGift: string;
  createdAt: string;
}

/** Person in charge of paying for gifts — at least 2 per department and station. */
export interface PaymentStaff {
  id: string;
  department: Department;
  station: Station;
  name: string;
  phone: string;
  role: 'Chính' | 'Dự phòng';
  createdAt: string;
}

export interface TemplateVersion {
  versionNumber: number;
  createdAt: string;
  status: 'draft' | 'published' | 'archived';
  subjectVi: string;
  subjectEn: string;
  bodyVi: string;
  bodyEn: string;
}

export interface Template extends BaseEntity {
  name: string;
  category: TemplateCategory;
  currentVersion: number;
  versions: TemplateVersion[];
  signatureId?: string;
}

export interface Signature extends BaseEntity {
  name: string;
  /** Free-form rich text (from the Outlook-style editor) — may include
   * formatted text, colors, font sizes, and inline images. */
  htmlContent: string;
  isDefault: boolean;
  versionNumber: number;
  /** Optional scheduled window (e.g. Tết, Christmas). When today falls
   * inside [effectiveFrom, effectiveTo] for any signature, that signature
   * is used automatically instead of the manually-set default. */
  effectiveFrom?: string; // ISO date "YYYY-MM-DD"
  effectiveTo?: string; // ISO date "YYYY-MM-DD"
}

export interface HistoryRecord extends BaseEntity {
  type: 'email' | 'card';
  customerId: string;
  customerName: string;
  gender: Gender;
  language: Language;
  templateId: string;
  generatedContent?: string;
}

/** Text alignment relative to the calibrated (xPercent, yPercent) anchor point. */
export type TextAlign = 'left' | 'center' | 'right';

/**
 * A reusable, pre-calibrated eCard background: a PNG (stored in Supabase
 * Storage) plus exactly where/how the customer's name (and optionally a
 * message paragraph) should be drawn onto it. Saved once by an
 * admin/manager, then reused for every customer of that gender without
 * re-uploading or re-positioning each time.
 */
export interface CardTemplate extends BaseEntity {
  name: string;
  gender: 'male' | 'female';
  /** Anchor position as a percentage (0-100) of image width/height — stays
   * correct regardless of how the image is later resized/rendered. */
  namePosition: { xPercent: number; yPercent: number };
  font: {
    family: string;
    sizePx: number;
    color: string; // hex
    align: TextAlign;
    bold?: boolean;
    italic?: boolean;
  };
  /** Optional message paragraph block (e.g. the birthday wishes text).
   * `text` may contain placeholders ({{FULL_NAME}}, {{PRONOUN}}, …) and
   * literal newlines — newlines are rendered exactly as typed, never
   * auto-reflowed, so manually-formatted copy stays intact. */
  messageBox?: {
    text: string;
    xPercent: number;
    yPercent: number;
    lineHeightPx: number;
    font: {
      family: string;
      sizePx: number;
      color: string;
      align: TextAlign;
      bold?: boolean;
      italic?: boolean;
    };
  };
  isDefault: boolean;
}

/** A proof-of-delivery photo for a gift-visit customer, archived under
 * the calendar year it was given. A customer can have one per year (or
 * more, if re-uploaded) — browsable/deletable per year independently of
 * the customer's live tracking status. */
export interface GiftPhoto {
  id: string;
  customerId: string;
  year: number;
  imagePath: string;
  createdAt: string;
}

/** A logged-in team member. Backed by Supabase Auth (auth.users) + a
 * `profiles` row for app-specific fields — there is no local password
 * storage; Supabase handles authentication. */
export interface Profile {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  /** COM or OPS — set for managers and staff. */
  department?: Department;
  /** Code written in the customers' PIC column — set for staff. */
  pic?: string;
  /** Appointed (max 3 per department) to choose gifts during the gift window. */
  giftPicker?: boolean;
  createdAt: string;
}
