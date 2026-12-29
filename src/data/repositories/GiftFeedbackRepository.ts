import { supabase } from '../../lib/supabaseClient';
import { giftFeedbackFromRow, type GiftFeedbackRow } from '../supabase/rowMappers';
import type { GiftFeedback } from '../../types/entities';
import { RepositoryError } from '../errors';

const TABLE = 'gift_feedback';

export class GiftFeedbackRepository {
  async listForCustomer(customerId: string): Promise<GiftFeedback[]> {
    const { data, error } = await supabase.from(TABLE).select('*').eq('customer_id', customerId).order('created_at', { ascending: false });
    if (error) throw new RepositoryError(`Failed to list feedback: ${error.message}`, error);
    return (data as GiftFeedbackRow[]).map(giftFeedbackFromRow);
  }

  async create(input: Omit<GiftFeedback, 'id' | 'createdAt'>): Promise<GiftFeedback> {
    const { data, error } = await supabase.from(TABLE).insert({
      customer_id: input.customerId,
      by_name: input.byName,
      likes: input.likes,
      dislikes: input.dislikes,
      next_gift: input.nextGift,
    }).select().single();
    if (error) throw new RepositoryError(`Failed to save feedback: ${error.message}`, error);
    return giftFeedbackFromRow(data as GiftFeedbackRow);
  }
}

export const giftFeedbackRepository = new GiftFeedbackRepository();
