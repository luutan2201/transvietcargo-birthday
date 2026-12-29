import type { Customer, Department, Profile, UserRole } from '../../types/entities';

export type Permission =
  | 'customers.view' | 'customers.edit' | 'customers.delete'
  | 'templates.view' | 'templates.edit'
  | 'email.generate' | 'card.generate'
  | 'history.view' | 'history.delete'
  | 'settings.edit' | 'admin.access' | 'backup.manage'
  | 'tracking.manage'
  | 'gifts.manage'
  | 'requests.review'
  | 'requests.view';

/**
 * Roles (display names in brackets):
 *  mkt     [MKT]            — full access, the highest authority. Sends
 *                             eCards/emails, supervises gifts, manages
 *                             accounts and the gift catalog.
 *  hr      [Admin]          — HR/admin: orders gifts. Views customers,
 *                             uploads real gift photos and edits the gift
 *                             catalog. Cannot edit customer information.
 *  manager [Manager COM/OPS] — sees every customer but edits only the
 *                             customers of their own department, picks
 *                             gifts for them and reviews their team's
 *                             edit requests. Does not send eCards.
 *  staff   [Staff]          — sales/ops staff: read-only; proposes edits
 *                             that their department's manager approves.
 *
 * The per-customer rules (department scoping) live in the can*()
 * helpers below; ROLE_PERMISSIONS only holds role-wide capabilities.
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
    'requests.review',
    'requests.view',
  ],
  hr: ['customers.view', 'gifts.manage'],
  manager: ['customers.view', 'requests.review', 'requests.view'],
  staff: ['customers.view', 'requests.view'],
};

export const ROLE_LABELS: Record<UserRole, string> = {
  mkt: 'MKT',
  hr: 'Admin',
  manager: 'Manager',
  staff: 'Staff',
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

type Who = Pick<Profile, 'role' | 'department'> | null | undefined;
type CustomerLike = Pick<Customer, 'department'>;
const deptOf = (c: CustomerLike): Department => c.department ?? 'COM';

/** Edit a customer's information directly (no approval needed). */
export function canEditCustomer(who: Who, customer: CustomerLike): boolean {
  if (!who) return false;
  if (who.role === 'mkt') return true;
  return who.role === 'manager' && who.department === deptOf(customer);
}

/** Staff cannot edit directly but may propose a change for their
 * department's manager to approve. */
export function canProposeEdit(who: Who, customer: CustomerLike): boolean {
  return !!who && who.role === 'staff' && who.department === deptOf(customer);
}

/** Choose (or propose) the gift for a customer. */
export function canPickGift(who: Who, customer: CustomerLike): boolean {
  return canEditCustomer(who, customer);
}

/** Upload the real photo of the purchased gift. */
export function canUploadGiftPhoto(who: Who, customer: CustomerLike): boolean {
  if (!who) return false;
  if (who.role === 'mkt' || who.role === 'hr') return true;
  return who.role === 'manager' && who.department === deptOf(customer);
}

/** Tick "eCard sent" — only MKT sends eCards. */
export function canMarkEcardSent(who: Who): boolean {
  return who?.role === 'mkt';
}

/** Tick "gift given" — MKT and HR (the person who buys/delivers). */
export function canMarkGiftGiven(who: Who): boolean {
  return who?.role === 'mkt' || who?.role === 'hr';
}

/** Approve/reject an edit request raised for a customer of `department`. */
export function canResolveRequest(who: Who, department: Department): boolean {
  if (!who) return false;
  if (who.role === 'mkt') return true;
  return who.role === 'manager' && who.department === department;
}
