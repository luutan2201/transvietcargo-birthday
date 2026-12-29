import { supabase } from '../../lib/supabaseClient';
import { editRequestFromRow, type EditRequestRow } from '../supabase/rowMappers';
import type { EditRequest, RequestStatus } from '../../types/entities';
import { RepositoryError } from '../errors';

const TABLE = 'edit_requests';

export type NewEditRequest = Pick<EditRequest,
  'customerId' | 'customerName' | 'department' | 'field' | 'fieldLabel' | 'oldValue' | 'newValue' | 'oldDisplay' | 'newDisplay' | 'reason' | 'requestedBy' | 'requestedByName'>;

export class EditRequestRepository {
  async list(): Promise<EditRequest[]> {
    const { data, error } = await supabase.from(TABLE).select('*').order('created_at', { ascending: false }).limit(500);
    if (error) throw new RepositoryError(`Failed to list requests: ${error.message}`, error);
    return (data as EditRequestRow[]).map(editRequestFromRow);
  }

  async listForCustomer(customerId: string): Promise<EditRequest[]> {
    const { data, error } = await supabase.from(TABLE).select('*').eq('customer_id', customerId).order('created_at', { ascending: false });
    if (error) throw new RepositoryError(`Failed to list requests: ${error.message}`, error);
    return (data as EditRequestRow[]).map(editRequestFromRow);
  }

  async create(input: NewEditRequest): Promise<EditRequest> {
    const { data, error } = await supabase.from(TABLE).insert({
      customer_id: input.customerId,
      customer_name: input.customerName,
      department: input.department,
      field: input.field,
      field_label: input.fieldLabel,
      old_value: input.oldValue,
      new_value: input.newValue,
      old_display: input.oldDisplay,
      new_display: input.newDisplay,
      reason: input.reason,
      requested_by: input.requestedBy ?? null,
      requested_by_name: input.requestedByName,
    }).select().single();
    if (error) throw new RepositoryError(`Failed to send request: ${error.message}`, error);
    return editRequestFromRow(data as EditRequestRow);
  }

  async resolve(id: string, status: Exclude<RequestStatus, 'pending'>, byName: string): Promise<void> {
    const { error } = await supabase.from(TABLE)
      .update({ status, resolved_by_name: byName, resolved_at: new Date().toISOString() })
      .eq('id', id)
      .eq('status', 'pending'); // never re-resolve a request someone else just handled
    if (error) throw new RepositoryError(`Failed to update request: ${error.message}`, error);
  }
}

export const editRequestRepository = new EditRequestRepository();
