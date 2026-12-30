import type { Customer, Department, Profile, UserRole } from '../../types/entities';

export type Permission =
  | 'customers.view' | 'customers.edit' | 'customers.delete'
  | 'templates.view' | 'templates.edit'
  | 'email.generate' | 'card.generate'
  | 'history.view' | 'history.delete'
  | 'settings.edit' | 'admin.access' | 'backup.manage'
  | 'tracking.manage'
  | 'gifts.manage'
  | 'requests.handle'
  | 'requests.view'
  | 'payers.view'
  | 'payers.manage';

/**
 * Roles (display names in brackets):
 *  mkt     [MKT]            — the person in charge of the app, highest
 *                             authority. The only one who edits customers
 *                             directly. Receives and handles every
 *                             "Chỉnh sửa" request, sends eCards, manages
 *                             accounts, the gift catalog and the gift
 *                             window, and may always choose gifts.
 *  hr      [Admin]          — HR/admin: orders gifts. Views customers,
 *                             manages the gift catalog with MKT, uploads
 *                             real gift photos and presses "Hoàn thành".
 *                             Sets the receive date. Cannot edit customers.
 *  manager [Manager COM/OPS] — sees their department's customers; sends
 *                             "Chỉnh sửa" requests to MKT; may be appointed
 *                             as a gift picker.
 *  staff   [Staff]          — sales/ops staff: sees the customers they are
 *                             PIC of; sends "Chỉnh sửa" requests; may be
 *                             appointed as a gift picker.
 *  bod     [BOD]            — read-only overview.
 *
 * The per-customer rules live in the can*() helpers below;
 * ROLE_PERMISSIONS only holds role-wide capabilities.
 */
const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  mkt: [
    'customers.view', 'customers.edit', 'customers.delete',
    'templates.view', 'templates.edit',
    'email.generate', 'card.generate',
    'history.view', 'history.delete',
    'settings.edit', 'admin.access', 'backup.manage',
    'tracking.manage',
    'gifts.manage',
    'requests.handle',
    'requests.view',
    'payers.view', 'payers.manage',
  ],
  hr: ['customers.view', 'gifts.manage', 'payers.view'],
  manager: ['customers.view', 'requests.view'],
  staff: ['customers.view', 'requests.view'],
  bod: ['customers.view'],
};

export const ROLE_LABELS: Record<UserRole, string> = {
  mkt: 'MKT',
  hr: 'Admin',
  manager: 'Manager',
  staff: 'Staff',
  bod: 'BOD',
};

export function roleLabel(profile: Pick<Profile, 'role' | 'department'>): string {
  if (profile.role === 'manager') return `Manager ${profile.department ?? ''}`.trim();
  if (profile.role === 'staff' && profile.department) return `Staff ${profile.department}`;
  return ROLE_LABELS[profile.role];
}

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function getPermissions(role: UserRole): Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

type Who = Pick<Profile, 'role' | 'department'> & Partial<Pick<Profile, 'pic' | 'giftPicker'>> | null | undefined;
type CustomerLike = Pick<Customer, 'department'>;
const deptOf = (c: CustomerLike): Department => c.department ?? 'COM';
const same = (a?: string, b?: string) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

/** Edit a customer's information directly. Only MKT. */
export function canEditCustomer(who: Who): boolean {
  return who?.role === 'mkt';
}

/** Set the date the gift arrives at the company — MKT asks first, Admin adjusts. */
export function canEditReceiveDate(who: Who): boolean {
  return who?.role === 'mkt' || who?.role === 'hr';
}

/**
 * Send a "Chỉnh sửa" request to MKT for this customer: Staff for the
 * customers they are PIC of (or unassigned customers of their
 * department), Manager for their department's customers.
 */
export function canRequestChange(who: Who, customer: CustomerLike & Pick<Customer, 'pic'>): boolean {
  if (!who) return false;
  if (who.role === 'manager') return who.department === deptOf(customer);
  if (who.role === 'staff') return same(who.pic, customer.pic) || (!customer.pic?.trim() && who.department === deptOf(customer));
  return false;
}

/**
 * Choose the gift. MKT always can. A department's appointed gift pickers
 * can only while the gift window is open, and only for their own department.
 */
export function canPickGift(who: Who, customer: CustomerLike & Pick<Customer, 'greetingType' | 'giftCancelled' | 'giftGiven'>, windowOpen: boolean): boolean {
  if (!who) return false;
  if (customer.greetingType !== 'gift_visit' || customer.giftCancelled || customer.giftGiven) return false;
  if (who.role === 'mkt') return true;
  return windowOpen && !!who.giftPicker && (who.role === 'manager' || who.role === 'staff') && who.department === deptOf(customer);
}

/** Change or remove the gift already chosen for a customer: MKT and Admin. */
export function canChangeChosenGift(who: Who, customer: Pick<Customer, 'greetingType' | 'giftCancelled' | 'giftGiven'>): boolean {
  return (who?.role === 'mkt' || who?.role === 'hr') && customer.greetingType === 'gift_visit' && !customer.giftCancelled && !customer.giftGiven;
}

/** Upload the real photo of the purchased gift. */
export function canUploadGiftPhoto(who: Who): boolean {
  return who?.role === 'mkt' || who?.role === 'hr';
}

/** Press "Hoàn thành" once the gift was handed over — needs the real photo first. */
export function canCompleteGift(who: Who, customer: Pick<Customer, 'greetingType' | 'giftCancelled' | 'giftGiven'>, hasPhoto: boolean): boolean {
  return canUploadGiftPhoto(who) && customer.greetingType === 'gift_visit' && !customer.giftCancelled && !customer.giftGiven && hasPhoto;
}

/** Tick "eCard sent" — only MKT sends eCards. */
export function canMarkEcardSent(who: Who): boolean {
  return who?.role === 'mkt';
}

/** Mark that a customer will not receive a gift any more (directly). Others ask through "Chỉnh sửa". */
export function canCancelGift(who: Who): boolean {
  return who?.role === 'mkt';
}

/** Write "Góp ý" about a customer's gift. Everyone but BOD (view-only). */
export function canGiveFeedback(who: Who): boolean {
  return !!who && who.role !== 'bod';
}

/** Receive requests and move them to "Đang xử lý" / "Đã hoàn thành". */
export function canHandleRequests(who: Who): boolean {
  return who?.role === 'mkt';
}

/** Roles that can be appointed as a department's gift picker. */
export function canBeGiftPicker(role: UserRole): boolean {
  return role === 'manager' || role === 'staff';
}
