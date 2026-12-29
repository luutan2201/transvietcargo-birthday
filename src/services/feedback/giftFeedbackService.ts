import { giftFeedbackRepository } from '../../data/repositories/GiftFeedbackRepository';
import { canGiveFeedback } from '../auth/permissions';
import { ValidationError } from '../../data/errors';
import type { GiftFeedback, Profile } from '../../types/entities';

export const giftFeedbackService = {
  listForCustomer: (customerId: string) => giftFeedbackRepository.listForCustomer(customerId),

  async add(who: Profile, customerId: string, input: { likes: string; dislikes: string; nextGift: string }): Promise<GiftFeedback> {
    if (!canGiveFeedback(who)) throw new ValidationError('Bạn chỉ có quyền xem góp ý.');
    const likes = input.likes.trim();
    const dislikes = input.dislikes.trim();
    const nextGift = input.nextGift.trim();
    if (!likes && !dislikes && !nextGift) throw new ValidationError('Cần nhập ít nhất một ý kiến.');
    return giftFeedbackRepository.create({ customerId, byName: who.displayName, likes, dislikes, nextGift });
  },
};
