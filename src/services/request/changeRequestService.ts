import { changeRequestRepository } from '../../data/repositories/ChangeRequestRepository';
import { customerService } from '../customer/customerService';
import { canHandleRequests, canRequestChange } from '../auth/permissions';
import { displayFieldValue, getFieldDef, INFO_REQUEST_FIELDS } from '../../utils/customerFields';
import { isEditOpen } from '../../utils/giftRules';
import { ValidationError } from '../../data/errors';
import { normalizeExternalUrl } from '../../utils/url';
import type { ChangeRequest, ChangeType, Customer, Profile } from '../../types/entities';

export interface ChangeInput {
  type: ChangeType;
  /** type 'info': which field, and its new raw value. */
  field?: string;
  value?: string;
  /** type 'gift': catalog gift the sender would like (optional). */
  giftId?: string;
  /** type 'gift': link to the product being proposed (optional). */
  link?: string;
  detail: string;
}

/** One line describing what a request asks for (list rows and the customer's history). */
export function summarizeRequest(r: ChangeRequest, giftNames: Record<string, string>): string {
  let head = '';
  if (r.type === 'info' && r.field) {
    const def = getFieldDef(r.field);
    head = `${def ? def.label : r.field} → ${def ? displayFieldValue(def, r.newValue ?? '') : r.newValue}. `;
  }
  if (r.type === 'gift' && r.giftId) head = `Đề xuất: ${giftNames[r.giftId] ?? '(quà đã bị xóa)'}. `;
  const tail = r.type === 'gift' && r.newValue ? ` Link: ${r.newValue}` : '';
  return (head + r.detail + tail).trim();
}

export const changeRequestService = {
  list: () => changeRequestRepository.list(),
  listForCustomer: (customerId: string) => changeRequestRepository.listForCustomer(customerId),

  /** Staff / Manager ask MKT for a change. Closed 7 days before the gift day. */
  async submit(who: Profile, customer: Customer, input: ChangeInput, today: string): Promise<ChangeRequest> {
    if (!canRequestChange(who, customer)) throw new ValidationError('Bạn không có quyền gửi chỉnh sửa cho khách này.');
    if (!isEditOpen(customer, today)) {
      throw new ValidationError('Đã khóa chỉnh sửa: chỉ được gửi tối đa 7 ngày trước ngày tặng. Liên hệ trực tiếp MKT nếu khẩn.');
    }
    const detail = input.detail.trim();
    let field: string | undefined;
    let newValue: string | undefined;
    if (input.type === 'info') {
      const def = input.field && INFO_REQUEST_FIELDS.includes(input.field) ? getFieldDef(input.field) : undefined;
      if (!def) throw new ValidationError('Chọn thông tin cần sửa.');
      newValue = (input.value ?? '').trim();
      if (!newValue) throw new ValidationError('Cần nhập giá trị mới.');
      def.toPatch(newValue); // validates, e.g. a malformed email
      if (def.read(customer) === newValue) throw new ValidationError('Giá trị mới giống giá trị hiện tại.');
      field = def.key;
    } else if (input.type === 'gift') {
      const link = (input.link ?? '').trim();
      if (link) {
        newValue = normalizeExternalUrl(link) ?? undefined;
        if (!newValue) throw new ValidationError('Link sản phẩm không hợp lệ.');
      }
      if (!detail && !input.giftId && !link) throw new ValidationError('Nhập nội dung đề xuất, link sản phẩm hoặc chọn một quà trong kho.');
    } else if (!detail) {
      throw new ValidationError('Cần nhập nội dung yêu cầu.');
    }
    return changeRequestRepository.create({
      customerId: customer.id,
      customerName: customer.fullName,
      department: customer.department ?? 'COM',
      type: input.type,
      field,
      newValue,
      giftId: input.type === 'gift' ? input.giftId || undefined : undefined,
      detail,
      requestedBy: who.id,
      requestedByName: who.displayName,
    });
  },

  /** MKT received the request. */
  async startProcessing(who: Profile, request: ChangeRequest): Promise<void> {
    if (!canHandleRequests(who)) throw new ValidationError('Chỉ MKT xử lý yêu cầu.');
    await changeRequestRepository.setStatus(request.id, 'processing', ['new'], who.displayName);
  },

  /**
   * MKT finished the request. The types that map to a single field
   * (info, gift, cancel) are applied to the customer automatically; for
   * the others MKT edits the customer by hand before pressing the button.
   * Returns a sentence saying what happened.
   */
  async complete(who: Profile, request: ChangeRequest): Promise<string> {
    if (!canHandleRequests(who)) throw new ValidationError('Chỉ MKT xử lý yêu cầu.');
    let note = 'Đã hoàn thành';
    if (request.type === 'info' && request.field) {
      const def = getFieldDef(request.field);
      if (!def) throw new ValidationError('Trường này không còn được hỗ trợ.');
      await customerService.update(request.customerId, def.toPatch(request.newValue ?? ''));
      note += ', thông tin khách đã cập nhật';
    } else if (request.type === 'gift' && request.giftId) {
      await customerService.update(request.customerId, { giftId: request.giftId });
      note += ', quà của khách đã đổi';
    } else if (request.type === 'gift') {
      note += '. Đề xuất tự do: MKT chọn quà trong kho hoặc mua theo link rồi cập nhật cho khách';
    } else if (request.type === 'cancel') {
      await customerService.update(request.customerId, { giftCancelled: true, giftCancelReason: request.detail });
      note += `, dòng khách bị gạch ngang kèm ghi chú ${request.department} yêu cầu không tặng`;
    } else {
      note += '. Nhớ cập nhật thông tin khách theo nội dung yêu cầu';
    }
    await changeRequestRepository.setStatus(request.id, 'done', ['new', 'processing'], who.displayName);
    return note;
  },
};
