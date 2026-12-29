import { paymentStaffRepository } from '../../data/repositories/PaymentStaffRepository';
import { hasPermission } from '../auth/permissions';
import { ValidationError } from '../../data/errors';
import type { Department, PaymentStaff, Profile } from '../../types/entities';

/** Each department keeps at least this many people who can pay, so there is always a backup. */
export const MIN_PAYMENT_STAFF = 2;

export const paymentStaffService = {
  list: () => paymentStaffRepository.list(),

  async add(who: Profile, input: { department: Department; name: string; phone: string; role: 'Chính' | 'Dự phòng' }): Promise<PaymentStaff> {
    if (!hasPermission(who.role, 'payers.manage')) throw new ValidationError('Chỉ MKT quản lý nhân sự thanh toán.');
    const name = input.name.trim();
    if (!name) throw new ValidationError('Cần nhập họ tên.');
    return paymentStaffRepository.create({ department: input.department, name, phone: input.phone.trim(), role: input.role });
  },

  /** `all` = the current list, so the minimum can be checked before deleting. */
  async remove(who: Profile, member: PaymentStaff, all: PaymentStaff[]): Promise<void> {
    if (!hasPermission(who.role, 'payers.manage')) throw new ValidationError('Chỉ MKT quản lý nhân sự thanh toán.');
    if (all.filter((p) => p.department === member.department).length <= MIN_PAYMENT_STAFF) {
      throw new ValidationError(`Mỗi phòng ban cần ít nhất ${MIN_PAYMENT_STAFF} nhân sự thanh toán để dự phòng.`);
    }
    await paymentStaffRepository.remove(member.id);
  },
};
