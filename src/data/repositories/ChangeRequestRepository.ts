import { supabase } from '../../lib/supabaseClient';
import { changeRequestFromRow, type ChangeRequestRow } from '../supabase/rowMappers';
import type { ChangeRequest, ChangeStatus } from '../../types/entities';
import { RepositoryError } from '../errors';

const TABLE = 'change_requests';

export type NewChangeRequest = Pick<ChangeRequest,
  'customerId' | 'customerName' | 'department' | 'type' | 'field' | 'newValue' | 'giftId' | 'detail' | 'requestedBy' | 'requestedByName'>;

export class ChangeRequestRepository {
  async list(): Promise<ChangeRequest[]> {
    const { data, error } = await supabase.from(TABLE).select('*').order('created_at', { ascending: false }).limit(500);
    if (error) throw new RepositoryError(`Failed to list requests: ${error.message}`, error);
    return (data as ChangeRequestRow[]).map(changeRequestFromRow);
  }

  async listForCustomer(customerId: string): Promise<ChangeRequest[]> {
    const { data, error } = await supabase.from(TABLE).select('*').eq('customer_id', customerId).order('created_at', { ascending: false });
    if (error) throw new RepositoryError(`Failed to list requests: ${error.message}`, error);
    return (data as ChangeRequestRow[]).map(changeRequestFromRow);
  }

  async create(input: NewChangeRequest): Promise<ChangeRequest> {
    const { data, error } = await supabase.from(TABLE).insert({
      customer_id: input.customerId,
      customer_name: input.customerName,
      department: input.department,
      type: input.type,
      field: input.field ?? null,
      new_value: input.newValue ?? null,
      gift_id: input.giftId ?? null,
      detail: input.detail,
      requested_by: input.requestedBy ?? null,
      requested_by_name: input.requestedByName,
    }).select().single();
    if (error) throw new RepositoryError(`Failed to send request: ${error.message}`, error);
    return changeRequestFromRow(data as ChangeRequestRow);
  }

  /** Moves a request forward. `from` guards against two people updating the same request at once. */
  async setStatus(id: string, status: ChangeStatus, from: ChangeStatus[], byName: string): Promise<void> {
    const { error } = await supabase.from(TABLE)
      .update({ status, handled_by_name: byName, resolved_at: status === 'done' ? new Date().toISOString() : null })
      .eq('id', id)
      .in('status', from);
    if (error) throw new RepositoryError(`Failed to update request: ${error.message}`, error);
  }
}

export const changeRequestRepository = new ChangeRequestRepository();
