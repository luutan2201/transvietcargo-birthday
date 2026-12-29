import { describe, expect, it } from 'vitest';
import {
  canEditCustomer, canMarkEcardSent, canMarkGiftGiven, canPickGift, canProposeEdit,
  canResolveRequest, canUploadGiftPhoto, hasPermission, roleLabel,
} from './permissions';
import { profileFromRow } from './authService';

const mkt = { role: 'mkt', department: undefined } as const;
const hr = { role: 'hr', department: undefined } as const;
const mgrCom = { role: 'manager', department: 'COM' } as const;
const mgrOps = { role: 'manager', department: 'OPS' } as const;
const staffCom = { role: 'staff', department: 'COM' } as const;
const com = { department: 'COM' } as const;
const ops = { department: 'OPS' } as const;

describe('role permissions', () => {
  it('MKT edits everything', () => {
    expect(canEditCustomer(mkt, com)).toBe(true);
    expect(canEditCustomer(mkt, ops)).toBe(true);
    expect(hasPermission('mkt', 'admin.access')).toBe(true);
  });
  it('Admin (HR) never edits customers but uploads photos and manages the catalog', () => {
    expect(canEditCustomer(hr, com)).toBe(false);
    expect(canProposeEdit(hr, com)).toBe(false);
    expect(canUploadGiftPhoto(hr, ops)).toBe(true);
    expect(hasPermission('hr', 'gifts.manage')).toBe(true);
    expect(hasPermission('hr', 'admin.access')).toBe(false);
  });
  it('managers edit only their own department', () => {
    expect(canEditCustomer(mgrCom, com)).toBe(true);
    expect(canEditCustomer(mgrCom, ops)).toBe(false);
    expect(canPickGift(mgrOps, ops)).toBe(true);
    expect(canUploadGiftPhoto(mgrCom, ops)).toBe(false);
    expect(canResolveRequest(mgrCom, 'COM')).toBe(true);
    expect(canResolveRequest(mgrCom, 'OPS')).toBe(false);
    expect(hasPermission('manager', 'email.generate')).toBe(false);
  });
  it('staff only propose, for their own department', () => {
    expect(canEditCustomer(staffCom, com)).toBe(false);
    expect(canProposeEdit(staffCom, com)).toBe(true);
    expect(canProposeEdit(staffCom, ops)).toBe(false);
    expect(canResolveRequest(staffCom, 'COM')).toBe(false);
  });
  it('only MKT sends eCards; MKT and HR mark gifts given', () => {
    expect(canMarkEcardSent(mkt)).toBe(true);
    expect(canMarkEcardSent(mgrCom)).toBe(false);
    expect(canMarkGiftGiven(hr)).toBe(true);
    expect(canMarkGiftGiven(staffCom)).toBe(false);
  });
  it('treats a missing customer department as COM', () => {
    expect(canEditCustomer(mgrCom, {})).toBe(true);
    expect(canEditCustomer(mgrOps, {})).toBe(false);
  });
  it('labels roles with their department', () => {
    expect(roleLabel(mkt)).toBe('MKT');
    expect(roleLabel(hr)).toBe('Admin');
    expect(roleLabel(mgrOps)).toBe('Manager OPS');
    expect(roleLabel(staffCom)).toBe('Staff COM');
  });
});

describe('profileFromRow (database -> app roles)', () => {
  const base = { id: 'u', email: 'e@x.vn', display_name: 'E', pic: null, created_at: '' };
  it('maps the stored admin to MKT', () => {
    expect(profileFromRow({ ...base, role: 'admin', department: null }).role).toBe('mkt');
  });
  it('keeps old accounts working before the SQL migration runs', () => {
    expect(profileFromRow({ ...base, role: 'user', department: null })).toMatchObject({ role: 'staff', department: 'COM' });
    expect(profileFromRow({ ...base, role: 'manager', department: null }).role).toBe('mkt');
  });
  it('reads manager and staff departments and PIC', () => {
    expect(profileFromRow({ ...base, role: 'manager', department: 'OPS' })).toMatchObject({ role: 'manager', department: 'OPS' });
    expect(profileFromRow({ ...base, role: 'staff', department: 'COM', pic: 'HTH' })).toMatchObject({ role: 'staff', pic: 'HTH' });
  });
});
