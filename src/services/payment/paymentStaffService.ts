import { paymentStaffRepository } from '../../data/repositories/PaymentStaffRepository';
import { hasPermission } from '../auth/permissions';
import { ValidationError } from '../../data/errors';
import type { Department, PaymentStaff, Profile, Station } from '../../types/entities';
import { PAYMENT_STATIONS, forGroup } from '../../utils/paymentGroups';

/** Each department and station keeps at least this many people who can pay, so there is always a backup. */
export const MIN_PAYMENT_STAFF = 2;

export const paymentStaffService = {
  list: () => paymentStaffRepository.list(),

  async add(who: Profile, input: { department: Department; station: Station; name: string; phone: string; role: 'Chính' | 'Dự phòng' }): Promise<PaymentStaff> {
    if (!hasPermission(who.role, 'payers.manage')) throw new ValidationError('Chỉ MKT quản lý nhân sự thanh toán.');
    if (!PAYMENT_STATIONS[input.department].includes(input.station)) throw new ValidationError(`${input.department} không có khu vực ${input.station}.`);
    const name = input.name.trim();
    if (!name) throw new ValidationError('Cần nhập họ tên.');
    return paymentStaffRepository.create({ department: input.department, station: input.station, name, phone: input.phone.trim(), role: input.role });
  },

  /** `all` = the current list, so the minimum can be checked before deleting. */
  async remove(who: Profile, member: PaymentStaff, all: PaymentStaff[]): Promise<void> {
    if (!hasPermission(who.role, 'payers.manage')) throw new ValidationError('Chỉ MKT quản lý nhân sự thanh toán.');
    if (forGroup(all, member.department, member.station).length <= MIN_PAYMENT_STAFF) {
      throw new ValidationError(`${member.department} ${member.station} cần ít nhất ${MIN_PAYMENT_STAFF} nhân sự thanh toán để dự phòng.`);
    }
    await paymentStaffRepository.remove(member.id);
  },
};
