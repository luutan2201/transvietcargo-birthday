import type { Customer, CardTemplate, Template, Signature, HistoryRecord, GreetingType, Station, GiftPhoto, GiftCatalogItem, GiftCategory, ChangeRequest, ChangeType, ChangeStatus, GiftFeedback, PaymentStaff, Department } from '../../types/entities';

/** Postgres uses snake_case; the app's TS types use camelCase. These
 * mappers translate rows in both directions so the rest of the app never
 * has to think about the DB's column naming. */

export interface CustomerRow {
  id: string;
  year: number;
  full_name: string;
  first_name: string;
  last_name: string;
  gender: Customer['gender'];
  email: string;
  company: string | null;
  position: string | null;
  title: string | null;
  language: string;
  status: string;
  birth_date: string | null;
  greeting_type: GreetingType;
  station: Station;
  gift_suggestion: string | null;
  gift_budget: number | null;
  gift_link: string | null;
  pic: string | null;
  department: string | null;
  manager: string | null;
  payer: string | null;
  gift_id: string | null;
  ecard_sent: boolean;
  gift_given: boolean;
  gift_cancelled: boolean | null;
  gift_cancel_reason: string | null;
  gift_receive_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export function customerFromRow(r: CustomerRow): Customer {
  return {
    id: r.id,
    year: r.year,
    fullName: r.full_name,
    firstName: r.first_name,
    lastName: r.last_name,
    gender: r.gender,
    email: r.email,
    company: r.company ?? undefined,
    position: r.position ?? undefined,
    title: r.title ?? undefined,
    language: (r.language as Customer['language']) ?? 'vi',
    status: (r.status as Customer['status']) ?? 'active',
    birthDate: r.birth_date ?? undefined,
    greetingType: r.greeting_type,
    station: r.station,
    giftSuggestion: r.gift_suggestion ?? undefined,
    giftBudget: r.gift_budget ?? undefined,
    giftLink: r.gift_link || undefined,
    pic: r.pic ?? undefined,
    department: r.department === 'OPS' ? 'OPS' : 'COM',
    manager: r.manager ?? undefined,
    payer: r.payer ?? undefined,
    giftId: r.gift_id ?? undefined,
    ecardSent: r.ecard_sent,
    giftGiven: r.gift_given,
    giftCancelled: r.gift_cancelled ?? false,
    giftCancelReason: r.gift_cancel_reason ?? undefined,
    receiveDate: r.gift_receive_date ?? undefined,
    notes: r.notes ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

export function customerToRow(c: Partial<Customer>): Partial<CustomerRow> {
  const row: Partial<CustomerRow> = {};
  if (c.year !== undefined) row.year = c.year;
  if (c.fullName !== undefined) row.full_name = c.fullName;
  if (c.firstName !== undefined) row.first_name = c.firstName;
  if (c.lastName !== undefined) row.last_name = c.lastName;
  if (c.gender !== undefined) row.gender = c.gender;
  if (c.email !== undefined) row.email = c.email;
  if (c.company !== undefined) row.company = c.company ?? null;
  if (c.position !== undefined) row.position = c.position ?? null;
  if (c.title !== undefined) row.title = c.title ?? null;
  if (c.language !== undefined) row.language = c.language;
  if (c.status !== undefined) row.status = c.status;
  if (c.birthDate !== undefined) row.birth_date = c.birthDate ?? null;
  if (c.greetingType !== undefined) row.greeting_type = c.greetingType;
  if (c.station !== undefined) row.station = c.station;
  if (c.giftSuggestion !== undefined) row.gift_suggestion = c.giftSuggestion ?? null;
  if (c.giftBudget !== undefined) row.gift_budget = c.giftBudget ?? null;
  if (c.giftLink !== undefined) row.gift_link = c.giftLink || null;
  if (c.pic !== undefined) row.pic = c.pic || null;
  if (c.department !== undefined) row.department = c.department;
  if (c.manager !== undefined) row.manager = c.manager || null;
  if (c.payer !== undefined) row.payer = c.payer || null;
  if (c.giftId !== undefined) row.gift_id = c.giftId || null;
  if (c.ecardSent !== undefined) row.ecard_sent = c.ecardSent;
  if (c.giftGiven !== undefined) row.gift_given = c.giftGiven;
  if (c.giftCancelled !== undefined) row.gift_cancelled = c.giftCancelled;
  if (c.giftCancelReason !== undefined) row.gift_cancel_reason = c.giftCancelReason || null;
  if (c.receiveDate !== undefined) row.gift_receive_date = c.receiveDate || null;
  if (c.notes !== undefined) row.notes = c.notes ?? null;
  return row;
}

export interface CardTemplateRow {
  id: string;
  name: string;
  gender: CardTemplate['gender'];
  image_path: string;
  name_position: CardTemplate['namePosition'];
  font: CardTemplate['font'];
  message_box: CardTemplate['messageBox'] | null;
  is_default: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export function cardTemplateFromRow(r: CardTemplateRow): CardTemplate & { imagePath: string } {
  return {
    id: r.id,
    name: r.name,
    gender: r.gender,
    imagePath: r.image_path,
    namePosition: r.name_position,
    font: r.font,
    messageBox: r.message_box ?? undefined,
    isDefault: r.is_default,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

export interface TemplateRow {
  id: string;
  name: string;
  category: Template['category'];
  current_version: number;
  versions: Template['versions'];
  signature_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export function templateFromRow(r: TemplateRow): Template {
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    currentVersion: r.current_version,
    versions: r.versions,
    signatureId: r.signature_id ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

export interface SignatureRow {
  id: string;
  name: string;
  html_content: string;
  is_default: boolean;
  version_number: number;
  effective_from: string | null;
  effective_to: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export function signatureFromRow(r: SignatureRow): Signature {
  return {
    id: r.id,
    name: r.name,
    htmlContent: r.html_content,
    isDefault: r.is_default,
    versionNumber: r.version_number,
    effectiveFrom: r.effective_from ?? undefined,
    effectiveTo: r.effective_to ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

export interface HistoryRow {
  id: string;
  type: HistoryRecord['type'];
  customer_id: string | null;
  customer_name: string;
  gender: HistoryRecord['gender'];
  language: string;
  template_id: string | null;
  generated_content: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export function historyFromRow(r: HistoryRow): HistoryRecord {
  return {
    id: r.id,
    type: r.type,
    customerId: r.customer_id ?? '',
    customerName: r.customer_name,
    gender: r.gender,
    language: r.language as HistoryRecord['language'],
    templateId: r.template_id ?? '',
    generatedContent: r.generated_content ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

export interface GiftPhotoRow {
  id: string;
  customer_id: string;
  year: number;
  image_path: string;
  created_at: string;
}

export function giftPhotoFromRow(r: GiftPhotoRow): GiftPhoto {
  return {
    id: r.id,
    customerId: r.customer_id,
    year: r.year,
    imagePath: r.image_path,
    createdAt: r.created_at,
  };
}

export interface GiftCatalogRow {
  id: string;
  name: string;
  category: string;
  price: number | string;
  supplier: string;
  region: Station;
  image_paths: string[] | null;
  created_at: string;
  updated_at: string;
}

export function giftCatalogFromRow(r: GiftCatalogRow): GiftCatalogItem {
  return {
    id: r.id,
    name: r.name,
    category: r.category as GiftCategory,
    price: Number(r.price),
    supplier: r.supplier,
    region: r.region,
    imagePaths: r.image_paths ?? [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function giftCatalogToRow(g: Partial<Omit<GiftCatalogItem, 'id' | 'createdAt' | 'updatedAt'>>): Partial<GiftCatalogRow> {
  const row: Partial<GiftCatalogRow> = {};
  if (g.name !== undefined) row.name = g.name;
  if (g.category !== undefined) row.category = g.category;
  if (g.price !== undefined) row.price = g.price;
  if (g.supplier !== undefined) row.supplier = g.supplier;
  if (g.region !== undefined) row.region = g.region;
  if (g.imagePaths !== undefined) row.image_paths = g.imagePaths;
  return row;
}

export interface ChangeRequestRow {
  id: string;
  customer_id: string;
  customer_name: string;
  department: string;
  type: ChangeType;
  field: string | null;
  new_value: string | null;
  gift_id: string | null;
  detail: string;
  requested_by: string | null;
  requested_by_name: string;
  status: ChangeStatus;
  handled_by_name: string | null;
  resolved_at: string | null;
  created_at: string;
}

export function changeRequestFromRow(r: ChangeRequestRow): ChangeRequest {
  return {
    id: r.id,
    customerId: r.customer_id,
    customerName: r.customer_name,
    department: (r.department === 'OPS' ? 'OPS' : 'COM') as Department,
    type: r.type,
    field: r.field ?? undefined,
    newValue: r.new_value ?? undefined,
    giftId: r.gift_id ?? undefined,
    detail: r.detail,
    requestedBy: r.requested_by ?? undefined,
    requestedByName: r.requested_by_name,
    status: r.status,
    handledByName: r.handled_by_name ?? undefined,
    resolvedAt: r.resolved_at ?? undefined,
    createdAt: r.created_at,
  };
}

export interface GiftFeedbackRow {
  id: string;
  customer_id: string;
  by_name: string;
  likes: string;
  dislikes: string;
  next_gift: string;
  created_at: string;
}

export function giftFeedbackFromRow(r: GiftFeedbackRow): GiftFeedback {
  return { id: r.id, customerId: r.customer_id, byName: r.by_name, likes: r.likes, dislikes: r.dislikes, nextGift: r.next_gift, createdAt: r.created_at };
}

export interface PaymentStaffRow {
  id: string;
  department: string;
  station?: string;
  name: string;
  phone: string;
  role: string;
  created_at: string;
}

export function paymentStaffFromRow(r: PaymentStaffRow): PaymentStaff {
  return {
    id: r.id,
    department: r.department === 'OPS' ? 'OPS' : 'COM',
    station: r.station === 'DAD' ? 'DAD' : r.station === 'HAN' ? 'HAN' : 'SGN',
    name: r.name,
    phone: r.phone,
    role: r.role === 'Chính' ? 'Chính' : 'Dự phòng',
    createdAt: r.created_at,
  };
}
