import { describe, expect, it } from 'vitest';
import {
  canBeGiftPicker, canCancelGift, canChangeChosenGift, canCompleteGift, canEditCustomer, canEditReceiveDate, canGiveFeedback,
  canHandleRequests, canMarkEcardSent, canPickGift, canRequestChange, canUploadGiftPhoto, hasPermission, roleLabel,
} from './permissions';
import { profileFromRow } from './authService';

const mkt = { role: 'mkt', department: undefined } as const;
const hr = { role: 'hr', department: undefined } as const;
const bod = { role: 'bod', department: undefined } as const;
const mgrCom = { role: 'manager', department: 'COM' } as const;
const staffCom = { role: 'staff', department: 'COM', pic: 'Cris' } as const;
const pickerCom = { role: 'staff', department: 'COM', pic: 'Cris', giftPicker: true } as const;
const com = { department: 'COM', pic: 'Cris' } as const;
const ops = { department: 'OPS', pic: 'Ann' } as const;
const gift = { greetingType: 'gift_visit', giftCancelled: false, giftGiven: false } as const;

describe('role permissions', () => {
  it('only MKT edits customer info directly', () => {
    expect(canEditCustomer(mkt)).toBe(true);
    for (const w of [hr, bod, mgrCom, staffCom]) expect(canEditCustomer(w)).toBe(false);
  });

  it('MKT and Admin set the receive date; others do not', () => {
    expect(canEditReceiveDate(mkt)).toBe(true);
    expect(canEditReceiveDate(hr)).toBe(true);
    expect(canEditReceiveDate(mgrCom)).toBe(false);
  });

  it('Staff and Manager can send change requests for their own scope only', () => {
    expect(canRequestChange(staffCom, com)).toBe(true);
    expect(canRequestChange(staffCom, ops)).toBe(false);
    expect(canRequestChange(mgrCom, com)).toBe(true);
    expect(canRequestChange(mgrCom, ops)).toBe(false);
    expect(canRequestChange(mkt, com)).toBe(false);
    expect(canRequestChange(bod, com)).toBe(false);
  });

  it('gift picking: MKT always, appointed pickers only while the window is open and in their department', () => {
    expect(canPickGift(mkt, { ...com, ...gift }, false)).toBe(true);
    expect(canPickGift(pickerCom, { ...com, ...gift }, true)).toBe(true);
    expect(canPickGift(pickerCom, { ...com, ...gift }, false)).toBe(false);
    expect(canPickGift(pickerCom, { ...ops, ...gift }, true)).toBe(false);
    expect(canPickGift(staffCom, { ...com, ...gift }, true)).toBe(false);
    expect(canPickGift(mkt, { ...com, ...gift, giftGiven: true }, true)).toBe(false);
    expect(canPickGift(mkt, { ...com, ...gift, giftCancelled: true }, true)).toBe(false);
    expect(canPickGift(mkt, { ...com, ...gift, greetingType: 'ecard_only' }, true)).toBe(false);
  });

  it('MKT and Admin can change or remove the chosen gift, others cannot', () => {
    expect(canChangeChosenGift(mkt, gift)).toBe(true);
    expect(canChangeChosenGift(hr, gift)).toBe(true);
    expect(canChangeChosenGift(pickerCom, gift)).toBe(false);
    expect(canChangeChosenGift(hr, { ...gift, giftGiven: true })).toBe(false);
  });

  it('real photo and Hoàn thành: Admin and MKT, and only with a photo', () => {
    expect(canUploadGiftPhoto(hr)).toBe(true);
    expect(canUploadGiftPhoto(mgrCom)).toBe(false);
    expect(canCompleteGift(hr, gift, true)).toBe(true);
    expect(canCompleteGift(hr, gift, false)).toBe(false);
    expect(canCompleteGift(staffCom, gift, true)).toBe(false);
  });

  it('eCard, cancelling and handling requests belong to MKT', () => {
    expect(canMarkEcardSent(mkt)).toBe(true);
    expect(canMarkEcardSent(hr)).toBe(false);
    expect(canCancelGift(mkt)).toBe(true);
    expect(canCancelGift(mgrCom)).toBe(false);
    expect(canHandleRequests(mkt)).toBe(true);
    expect(canHandleRequests(hr)).toBe(false);
  });

  it('feedback is open to everyone except BOD', () => {
    expect(canGiveFeedback(staffCom)).toBe(true);
    expect(canGiveFeedback(hr)).toBe(true);
    expect(canGiveFeedback(bod)).toBe(false);
  });

  it('BOD is view-only', () => {
    expect(hasPermission('bod', 'customers.view')).toBe(true);
    expect(hasPermission('bod', 'customers.edit')).toBe(false);
    expect(hasPermission('bod', 'requests.view')).toBe(false);
  });

  it('only managers and staff can be gift pickers; payers: MKT manages, Admin views', () => {
    expect(canBeGiftPicker('staff')).toBe(true);
    expect(canBeGiftPicker('manager')).toBe(true);
    expect(canBeGiftPicker('hr')).toBe(false);
    expect(hasPermission('mkt', 'payers.manage')).toBe(true);
    expect(hasPermission('hr', 'payers.view')).toBe(true);
    expect(hasPermission('hr', 'payers.manage')).toBe(false);
  });

  it('role labels', () => {
    expect(roleLabel({ role: 'manager', department: 'OPS' })).toBe('Manager OPS');
    expect(roleLabel({ role: 'bod', department: undefined })).toBe('BOD');
  });
});

describe('profileFromRow', () => {
  const base = { id: 'u', email: 'u@x.vn', display_name: 'U', created_at: '' };
  it('maps the DB admin role to MKT and reads bod and gift picker', () => {
    expect(profileFromRow({ ...base, role: 'admin' } as never).role).toBe('mkt');
    expect(profileFromRow({ ...base, role: 'bod' } as never).role).toBe('bod');
    const p = profileFromRow({ ...base, role: 'staff', department: 'COM', gift_picker: true } as never);
    expect(p.giftPicker).toBe(true);
  });
  it('tolerates legacy roles', () => {
    expect(profileFromRow({ ...base, role: 'user' } as never).role).toBe('staff');
    expect(profileFromRow({ ...base, role: 'manager' } as never).role).toBe('mkt');
  });
});
