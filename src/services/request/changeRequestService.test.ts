import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { Customer, Profile } from '../../types/entities';

const create = vi.fn();
const setStatus = vi.fn();
vi.mock('../../data/repositories/ChangeRequestRepository', () => ({
  changeRequestRepository: { create: (...a: unknown[]) => create(...a), setStatus: (...a: unknown[]) => setStatus(...a), list: vi.fn(), listForCustomer: vi.fn() },
}));
const update = vi.fn();
vi.mock('../customer/customerService', () => ({ customerService: { update: (...a: unknown[]) => update(...a), getById: vi.fn() } }));

import { changeRequestService } from './changeRequestService';

const customer = { id: 'c1', fullName: 'A', department: 'COM', pic: 'Cris', birthDate: '2027-01-01', year: 2027, greetingType: 'gift_visit' } as Customer;
const staff = { id: 'u', displayName: 'S', email: 's@x', role: 'staff', department: 'COM', pic: 'Cris', createdAt: '' } as Profile;
const mkt = { id: 'm', displayName: 'M', email: 'm@x', role: 'mkt', createdAt: '' } as Profile;

beforeEach(() => { create.mockReset(); setStatus.mockReset(); update.mockReset(); });

describe('changeRequestService.submit', () => {
  it('stores a request before the 7-day lock', async () => {
    create.mockResolvedValue({ id: 'r1' });
    await changeRequestService.submit(staff, customer, { type: 'other', detail: 'đổi người nhận' }, '2026-12-01');
    expect(create).toHaveBeenCalled();
  });
  it('rejects after the lock date', async () => {
    await expect(changeRequestService.submit(staff, customer, { type: 'other', detail: 'x' }, '2026-12-28')).rejects.toThrow();
    expect(create).not.toHaveBeenCalled();
  });
  it('rejects an empty detail for an "other" request', async () => {
    await expect(changeRequestService.submit(staff, customer, { type: 'other', detail: '  ' }, '2026-12-01')).rejects.toThrow();
  });
  it('rejects someone outside the customer scope', async () => {
    await expect(changeRequestService.submit({ ...staff, department: 'OPS', pic: 'Ann' } as Profile, customer, { type: 'other', detail: 'x' }, '2026-12-01')).rejects.toThrow();
  });
});

describe('gift proposals', () => {
  it('stores free text with a normalized product link', async () => {
    create.mockResolvedValue({ id: 'r1' });
    await changeRequestService.submit(staff, customer, { type: 'gift', detail: 'Tặng rượu vang', link: 'shopee.vn/abc' }, '2026-12-01');
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ type: 'gift', detail: 'Tặng rượu vang', newValue: 'https://shopee.vn/abc' }));
  });
  it('rejects an invalid link and an empty proposal', async () => {
    await expect(changeRequestService.submit(staff, customer, { type: 'gift', detail: 'x', link: 'javascript:alert(1)' }, '2026-12-01')).rejects.toThrow();
    await expect(changeRequestService.submit(staff, customer, { type: 'gift', detail: '' }, '2026-12-01')).rejects.toThrow();
  });
  it('is locked within 7 days of the gift date', async () => {
    await expect(changeRequestService.submit(staff, customer, { type: 'gift', detail: 'x' }, '2026-12-28')).rejects.toThrow();
  });
});

describe('changeRequestService handling', () => {
  it('only MKT moves a request to processing', async () => {
    await expect(changeRequestService.startProcessing(staff, { id: 'r', status: 'new' } as never)).rejects.toThrow();
    await changeRequestService.startProcessing(mkt, { id: 'r', status: 'new' } as never);
    expect(setStatus).toHaveBeenCalled();
  });
  it('completing a cancel request marks the gift as not given', async () => {
    update.mockResolvedValue({});
    await changeRequestService.complete(mkt, { id: 'r', status: 'processing', type: 'cancel', customerId: 'c1', detail: 'khách nghỉ', department: 'COM' } as never);
    expect(update).toHaveBeenCalledWith('c1', expect.objectContaining({ giftCancelled: true, giftCancelReason: 'khách nghỉ' }));
  });
});
