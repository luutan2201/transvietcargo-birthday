import { supabase } from '../../lib/supabaseClient';
import { paymentStaffFromRow, type PaymentStaffRow } from '../supabase/rowMappers';
import type { PaymentStaff } from '../../types/entities';
import { RepositoryError } from '../errors';

const TABLE = 'payment_staff';

export class PaymentStaffRepository {
  async list(): Promise<PaymentStaff[]> {
    const { data, error } = await supabase.from(TABLE).select('*').order('created_at', { ascending: true });
    if (error) throw new RepositoryError(`Failed to list payment staff: ${error.message}`, error);
    return (data as PaymentStaffRow[]).map(paymentStaffFromRow);
  }

  async create(input: Omit<PaymentStaff, 'id' | 'createdAt'>): Promise<PaymentStaff> {
    const { data, error } = await supabase.from(TABLE).insert(input).select().single();
    if (error) throw new RepositoryError(`Failed to add payment staff: ${error.message}`, error);
    return paymentStaffFromRow(data as PaymentStaffRow);
  }

  async remove(id: string): Promise<void> {
    const { error } = await supabase.from(TABLE).delete().eq('id', id);
    if (error) throw new RepositoryError(`Failed to remove payment staff: ${error.message}`, error);
  }
}

export const paymentStaffRepository = new PaymentStaffRepository();
