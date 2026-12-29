import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import type { Customer, GiftCatalogItem, Profile } from '../../types/entities';

let profile: Profile;
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ session: profile }) }));
const submit = vi.fn();
vi.mock('../../services/request/changeRequestService', async (orig) => ({
  ...(await orig<typeof import('../../services/request/changeRequestService')>()),
  changeRequestService: { listForCustomer: vi.fn().mockResolvedValue([]), list: vi.fn().mockResolvedValue([]), submit: (...a: unknown[]) => submit(...a) },
}));
vi.mock('../../services/feedback/giftFeedbackService', () => ({
  giftFeedbackService: { listForCustomer: vi.fn().mockResolvedValue([]), add: vi.fn() },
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

const as = (role: Profile['role'], department?: Profile['department'], extra: Partial<Profile> = {}): Profile => ({ id: 'u', email: 'u@x.vn', displayName: 'U', role, department, createdAt: '', ...extra });
const win = { from: '2026-11-01', to: '2026-12-31' };
// Gift day is 2027-01-01 (Fri); the request lock starts 7 days before.
const renderPanel = (c: Customer = customer, today = '2026-12-01') =>
  render(<CustomerDetailPanel customer={c} gifts={[lan, rose]} giftWindow={win} today={today} payers={[]} onUpdated={vi.fn()} />);

beforeEach(() => { submit.mockReset(); });

describe('CustomerDetailPanel', () => {
  it('shows the three tabs', async () => {
    profile = as('mkt');
    renderPanel();
    expect((await screen.findAllByText('Thông tin khách hàng')).length).toBeGreaterThan(0);
    expect(screen.getByText(/Đề xuất quà tặng/)).toBeTruthy();
    expect(screen.getByText(/Góp ý/)).toBeTruthy();
  });

  it('MKT edits directly and uploads the real photo', async () => {
    profile = as('mkt');
    renderPanel();
    expect((await screen.findAllByText('Sửa')).length).toBeGreaterThan(5);
    expect(screen.queryByText('✎ Chỉnh sửa')).toBeNull();
    expect(screen.getByText('Tải ảnh lên')).toBeTruthy();
  });

  it('Admin edits only the receive date and uploads the photo', async () => {
    profile = as('hr');
    renderPanel();
    expect((await screen.findAllByText('Sửa')).length).toBe(1);
    expect(screen.getByText('Tải ảnh lên')).toBeTruthy();
  });

  it('BOD and a Manager of the other department only look', async () => {
    profile = as('bod');
    const { unmount } = renderPanel();
    await screen.findAllByText('Thông tin khách hàng');
    expect(screen.queryByText('Sửa')).toBeNull();
    expect(screen.queryByText('✎ Chỉnh sửa')).toBeNull();
    unmount();
    profile = as('manager', 'OPS');
    renderPanel();
    await screen.findAllByText('Thông tin khách hàng');
    expect(screen.queryByText('✎ Chỉnh sửa')).toBeNull();
    expect(screen.queryByText('Tải ảnh lên')).toBeNull();
  });

  it('Staff of the department can press Chỉnh sửa before the lock', async () => {
    profile = as('manager', 'COM');
    renderPanel();
    const btn = await screen.findByText('✎ Chỉnh sửa');
    expect((btn as HTMLButtonElement).disabled).toBe(false);
  });

  it('Chỉnh sửa is locked within 7 days of the gift date', async () => {
    profile = as('manager', 'COM');
    renderPanel(customer, '2026-12-28');
    const btn = await screen.findByText('✎ Chỉnh sửa');
    expect((btn as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/Đã khóa từ/)).toBeTruthy();
  });

  it('the request form sends a typed request through changeRequestService.submit', async () => {
    profile = as('manager', 'COM');
    submit.mockResolvedValue(null);
    renderPanel();
    fireEvent.click(await screen.findByText('✎ Chỉnh sửa'));
    fireEvent.change(screen.getByDisplayValue('Sửa thông tin khách'), { target: { value: 'other' } });
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Khách chuyển công ty' } });
    fireEvent.click(screen.getByText('Gửi yêu cầu'));
    await waitFor(() => expect(submit).toHaveBeenCalled());
    const input = submit.mock.calls[0][2];
    expect(input.type).toBe('other');
    expect(input.detail).toBe('Khách chuyển công ty');
    expect(await screen.findByText(/Đã gửi yêu cầu cho MKT/)).toBeTruthy();
  });

  it('the gift tab shows only gifts within budget and an appointed picker can choose while the window is open', async () => {
    profile = as('staff', 'COM', { pic: 'Cris', giftPicker: true });
    renderPanel({ ...customer, pic: 'Cris' });
    fireEvent.click(await screen.findByText(/Đề xuất quà tặng/));
    expect(await screen.findByText('Lan hồ điệp 6 cành')).toBeTruthy();
    expect(screen.getAllByText('Chọn quà này').length).toBe(2);
  });

  it('a plain Staff sees the gifts but cannot pick', async () => {
    profile = as('staff', 'COM', { pic: 'Cris' });
    renderPanel({ ...customer, pic: 'Cris' });
    fireEvent.click(await screen.findByText(/Đề xuất quà tặng/));
    await screen.findByText('Lan hồ điệp 6 cành');
    expect(screen.queryByText('Chọn quà này')).toBeNull();
  });

  it('shows the picked gift image to everyone', async () => {
    profile = as('hr');
    renderPanel({ ...customer, giftId: 'g1' });
    const imgs = await screen.findAllByAltText('Lan hồ điệp 6 cành');
    expect(imgs[0].getAttribute('src')).toBe('https://img/lan.jpg');
  });
});
