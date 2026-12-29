import { giftWindowRepository, DEFAULT_GIFT_WINDOW, type GiftWindow } from '../../data/repositories/GiftWindowRepository';
import { hasPermission } from '../auth/permissions';
import { ValidationError } from '../../data/errors';
import type { Profile } from '../../types/entities';

export const giftWindowService = {
  /** Falls back to Nov 1 – Dec 31 if the settings cannot be read, so the page still works. */
  async get(): Promise<GiftWindow> {
    try {
      return await giftWindowRepository.get();
    } catch {
      return DEFAULT_GIFT_WINDOW;
    }
  },

  async save(who: Profile, w: GiftWindow): Promise<void> {
    if (!hasPermission(who.role, 'gifts.manage') || who.role !== 'mkt') throw new ValidationError('Chỉ MKT đổi thời hạn chọn quà.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(w.from) || !/^\d{4}-\d{2}-\d{2}$/.test(w.to)) throw new ValidationError('Chọn đủ ngày bắt đầu và ngày kết thúc.');
    if (w.from > w.to) throw new ValidationError('Ngày bắt đầu phải trước ngày kết thúc.');
    await giftWindowRepository.save(w);
  },
};
