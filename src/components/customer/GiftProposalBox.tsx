import { useState } from 'react';
import type { Customer, GiftCatalogItem } from '../../types/entities';
import type { ChangeInput } from '../../services/request/changeRequestService';
import { formatVnd } from '../gift/GiftImage';
import { formatDmy, editDeadline } from '../../utils/giftRules';

interface Props {
  customer: Customer;
  gifts: GiftCatalogItem[];
  /** Gift picked from the gallery with "Đề xuất quà này". */
  giftId: string;
  onGiftChange: (id: string) => void;
  open: boolean;
  onSubmit: (input: ChangeInput) => Promise<void>;
}

/** Staff / Manager suggest a gift: a catalog gift and/or free text plus a product link. Open until 7 days before the gift day. */
export function GiftProposalBox({ customer, gifts, giftId, onGiftChange, open, onSubmit }: Props) {
  const [detail, setDetail] = useState('');
  const [link, setLink] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const deadline = editDeadline(customer);
  const options = gifts.filter((g) => !customer.giftBudget || g.price <= customer.giftBudget);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ type: 'gift', giftId: giftId || undefined, link, detail });
      setDetail(''); setLink(''); onGiftChange('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không gửi được đề xuất');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="glass-panel" style={{ padding: 16, marginTop: 16, border: '1px solid #b7d3da' }}>
      <strong>Đề xuất quà tặng cho khách này</strong>
      <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 10px' }}>
        {open
          ? `Chọn một quà trong kho, hoặc ghi nội dung đề nghị kèm link sản phẩm. MKT sẽ xem và quyết định.${deadline ? ` Mở đến hết ${formatDmy(deadline)}.` : ''}`
          : `Đã khóa từ ${deadline ? formatDmy(deadline) : ''}: chỉ được đề xuất tối đa 7 ngày trước ngày tặng. Liên hệ trực tiếp MKT nếu khẩn.`}
      </p>
      <fieldset disabled={!open || busy} style={{ border: 'none', padding: 0, margin: 0, opacity: open ? 1 : 0.5 }}>
        <label style={lab}>
          Quà trong kho (không bắt buộc)
          <select value={giftId} onChange={(e) => onGiftChange(e.target.value)} style={inp}>
            <option value="">(không chọn, ghi đề xuất tự do bên dưới)</option>
            {options.map((g) => <option key={g.id} value={g.id}>{g.name} · {formatVnd(g.price)}</option>)}
          </select>
        </label>
        <label style={{ ...lab, marginTop: 10 }}>
          Nội dung đề nghị
          <textarea rows={3} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="Ví dụ: Khách thích rượu vang, đề xuất tặng chai Chivas 18 kèm hộp quà" style={{ ...inp, fontFamily: 'inherit' }} />
        </label>
        <label style={{ ...lab, marginTop: 10 }}>
          Link sản phẩm (không bắt buộc)
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://shopee.vn/..." style={inp} />
        </label>
        {error && <p role="alert" style={{ color: 'var(--color-danger)', fontSize: 13, margin: '8px 0 0' }}>{error}</p>}
        <button type="button" onClick={send} style={{ marginTop: 12, padding: '8px 16px', background: 'var(--color-primary)', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 700, cursor: open ? 'pointer' : 'not-allowed', fontFamily: 'inherit' }}>
          {busy ? 'Đang gửi…' : 'Gửi đề xuất'}
        </button>
      </fieldset>
    </div>
  );
}
const lab: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' };
const inp: React.CSSProperties = { width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #c5d6db', fontSize: 14 };
