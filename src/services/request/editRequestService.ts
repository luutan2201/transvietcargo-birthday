import { editRequestRepository } from '../../data/repositories/EditRequestRepository';
import { customerService } from '../customer/customerService';
import { canEditCustomer, canProposeEdit, canResolveRequest } from '../auth/permissions';
import { displayFieldValue, getFieldDef } from '../../utils/customerFields';
import { ValidationError } from '../../data/errors';
import type { Customer, EditRequest, Profile } from '../../types/entities';

/** Raw value -> text shown in the request list. `giftNames` maps catalog ids to names. */
function show(field: string, raw: string, giftNames: Record<string, string>): string {
  if (field === 'giftId') return raw ? giftNames[raw] ?? '(quà đã bị xóa)' : '(chưa chọn)';
  const def = getFieldDef(field);
  return def ? displayFieldValue(def, raw) : raw || '(trống)';
}

export const editRequestService = {
  list: () => editRequestRepository.list(),
  listForCustomer: (customerId: string) => editRequestRepository.listForCustomer(customerId),

  /**
   * Applies a change for whoever may make it:
   *  - MKT / the department's Manager: the customer is updated right away
   *    (returns the updated customer);
   *  - Staff of the same department: an edit request is created for the
   *    Manager to approve (returns null);
   *  - anyone else: refused.
   * The value is validated first, so a bad value is rejected before it
   * can reach either path.
   */
  async submitChange(
    who: Profile,
    customer: Customer,
    field: string,
    newRaw: string,
    giftNames: Record<string, string>,
    reason: string,
  ): Promise<Customer | null> {
    const def = getFieldDef(field);
    if (!def) throw new ValidationError('Trường này không sửa được.');
    const patch = def.toPatch(newRaw); // validates

    if (canEditCustomer(who, customer)) {
      return customerService.update(customer.id, field === 'giftCancelled' ? { ...patch, giftCancelReason: newRaw === 'true' ? reason.trim() : '' } : patch);
    }
    if (!canProposeEdit(who, customer)) throw new ValidationError('Bạn không có quyền chỉnh sửa khách này.');
    if (!reason.trim()) throw new ValidationError('Cần nhập lý do thay đổi.');

    const oldRaw = def.read(customer);
    if (oldRaw === newRaw.trim()) throw new ValidationError('Giá trị mới giống giá trị hiện tại.');
    await editRequestRepository.create({
      customerId: customer.id,
      customerName: customer.fullName,
      department: customer.department ?? 'COM',
      field,
      fieldLabel: def.label.split(' (')[0],
      oldValue: oldRaw,
      newValue: newRaw.trim(),
      oldDisplay: show(field, oldRaw, giftNames),
      newDisplay: show(field, newRaw.trim(), giftNames),
      reason: reason.trim(),
      requestedBy: who.id,
      requestedByName: who.displayName,
    });
    return null;
  },

  async approve(who: Profile, request: EditRequest): Promise<void> {
    if (!canResolveRequest(who, request.department)) throw new ValidationError('Bạn không có quyền duyệt yêu cầu này.');
    const def = getFieldDef(request.field);
    if (!def) throw new ValidationError('Trường này không còn được hỗ trợ.');
    const patch = def.toPatch(request.newValue);
    await customerService.update(request.customerId, request.field === 'giftCancelled' ? { ...patch, giftCancelReason: request.newValue === 'true' ? request.reason : '' } : patch);
    await editRequestRepository.resolve(request.id, 'approved', who.displayName);
  },

  async reject(who: Profile, request: EditRequest): Promise<void> {
    if (!canResolveRequest(who, request.department)) throw new ValidationError('Bạn không có quyền từ chối yêu cầu này.');
    await editRequestRepository.resolve(request.id, 'rejected', who.displayName);
  },
};
