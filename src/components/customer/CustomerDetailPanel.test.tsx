import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import type { Customer, GiftCatalogItem, Profile } from '../../types/entities';

let profile: Profile;
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ session: profile }) }));
const submitChange = vi.fn();
vi.mock('../../services/request/editRequestService', () => ({
  editRequestService: { listForCustomer: vi.fn().mockResolvedValue([]), submitChange: (...a: unknown[]) => submitChange(...a) },
}));
vi.mock('../../services/gift/giftPhotoService', () => ({
  giftPhotoService: { listByCustomer: vi.fn().mockResolvedValue([]), getImageUrl: () => '', upload: vi.fn(), delete: vi.fn() },
}));
vi.mock('../../services/gift/giftCatalogService', async (orig) => ({
  ...(await orig<typeof import('../../services/gift/giftCatalogService')>()),
  giftCatalogService: { imageUrl: (p: string) => `https://img/${p}` },
}));

import { CustomerDetailPanel } from './CustomerDetailPanel';

const customer = {
  id: 'c1', year: 2027, fullName: 'Lê Long Phụng', firstName: 'Phụng', lastName: 'Lê Long', gender: 'female', email: 'a@b.vn',
  company: 'TLLOG', position: 'GM', language: 'vi', status: 'active', birthDate: '2027-01-01', greetingType: 'gift_visit', station: 'SGN',
  department: 'COM', giftBudget: 2000000, ecardSent: false, giftGiven: false, createdAt: '', updatedAt: '',
} as Customer;
const lan: GiftCatalogItem = { id: 'g1', name: 'Lan hồ điệp 6 cành', category: 'Lan', price: 1800000, supplier: 'NCC A', region: 'SGN', imagePaths: ['lan.jpg'], createdAt: '', updatedAt: '' };
const rose: GiftCatalogItem = { id: 'g2', name: 'Hoa cắm hồng', category: 'Hoa cắm', price: 1200000, supplier: 'NCC A', region: 'SGN', imagePaths: [], createdAt: '', updatedAt: '' };

const as = (role: Profile['role'], department?: Profile['department']): Profile => ({ id: 'u', email: 'u@x.vn', displayName: 'U', role, department, createdAt: '' });
const renderPanel = (c: Customer = customer) => render(<CustomerDetailPanel customer={c} gifts={[lan, rose]} onUpdated={vi.fn()} />);

beforeEach(() => { submitChange.mockReset(); });

describe('CustomerDetailPanel', () => {
  it('MKT edits directly', async () => {
    profile = as('mkt');
    renderPanel();
    expect((await screen.findAllByText('Sửa')).length).toBeGreaterThan(5);
    expect(screen.queryByText('Đề xuất sửa')).toBeNull();
    expect(screen.getByText('Tải ảnh lên')).toBeTruthy();
  });

  it('Admin (HR) sees no edit buttons but can upload the real photo', async () => {
    profile = as('hr');
    renderPanel();
    await screen.findByText('Thông tin chi tiết');
    expect(screen.queryByText('Sửa')).toBeNull();
    expect(screen.queryByText('Đề xuất sửa')).toBeNull();
    expect(screen.getByText('Tải ảnh lên')).toBeTruthy();
  });

  it('a Manager cannot edit the other department', async () => {
    profile = as('manager', 'OPS');
    renderPanel();
    await screen.findByText('Thông tin chi tiết');
    expect(screen.queryByText('Sửa')).toBeNull();
    expect(screen.queryByText('Tải ảnh lên')).toBeNull();
  });

  it('Staff must give a reason and the change goes through submitChange as a proposal', async () => {
    profile = as('staff', 'COM');
    submitChange.mockResolvedValue(null);
    renderPanel();
    const buttons = await screen.findAllByText('Đề xuất sửa');
    fireEvent.click(buttons[0]);
    fireEvent.change(screen.getByDisplayValue('Lê Long Phụng'), { target: { value: 'Lê Phụng' } });
    fireEvent.change(screen.getByPlaceholderText('Lý do thay đổi (bắt buộc)'), { target: { value: 'Khách đổi tên' } });
    fireEvent.click(screen.getByText('Gửi yêu cầu'));
    await waitFor(() => expect(submitChange).toHaveBeenCalled());
    const [, , field, raw, , reason] = submitChange.mock.calls[0];
    expect([field, raw, reason]).toEqual(['fullName', 'Lê Phụng', 'Khách đổi tên']);
    expect(await screen.findByText(/Đã gửi yêu cầu cho Manager COM/)).toBeTruthy();
  });

  it('the gift dropdown lists samples with the budget filter and picks one', async () => {
    profile = as('mkt');
    submitChange.mockResolvedValue({ ...customer, giftId: 'g1' });
    renderPanel();
    fireEvent.click(await screen.findByText(/Chọn quà tặng: Lan/));
    expect(screen.getByText('Lan hồ điệp 6 cành')).toBeTruthy();
    expect(screen.getByText('Hoa cắm hồng')).toBeTruthy();
    fireEvent.click(screen.getByText('Lan', { selector: 'button' }));
    expect(screen.queryByText('Hoa cắm hồng')).toBeNull();
    fireEvent.click(screen.getByText('Lan hồ điệp 6 cành'));
    await waitFor(() => expect(submitChange).toHaveBeenCalled());
    expect(submitChange.mock.calls[0][2]).toBe('giftId');
    expect(submitChange.mock.calls[0][3]).toBe('g1');
  });

  it('shows the picked gift image to everyone', async () => {
    profile = as('hr');
    renderPanel({ ...customer, giftId: 'g1' });
    const imgs = await screen.findAllByAltText('Lan hồ điệp 6 cành');
    expect(imgs[0].getAttribute('src')).toBe('https://img/lan.jpg');
  });
});
