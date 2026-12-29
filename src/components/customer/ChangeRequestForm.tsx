import { useState } from 'react';
import { CHANGE_TYPE_LABELS, type ChangeType, type Customer, type GiftCatalogItem } from '../../types/entities';
import { displayFieldValue, getFieldDef, INFO_REQUEST_FIELDS } from '../../utils/customerFields';
import type { ChangeInput } from '../../services/request/changeRequestService';
import { formatVnd } from '../gift/GiftImage';

interface Props {
  customer: Customer;
  gifts: GiftCatalogItem[];
  onSubmit: (input: ChangeInput) => Promise<void>;
  onCancel: () => void;
}

const LABELS: Partial<Record<ChangeType, string>> = {
  cancel: 'Lý do không tặng nữa',
  recipient: 'Người nhận mới (họ tên, chức danh, email) và lý do',
};

/** The "Chỉnh sửa" form: what Staff / Manager fill in to ask MKT for a change. */
export function ChangeRequestForm({ customer, gifts, onSubmit, onCancel }: Props) {
  const [type, setType] = useState<ChangeType>('info');
  const [field, setField] = useState(INFO_REQUEST_FIELDS[0]);
  const [value, setValue] = useState('');
  const [giftId, setGiftId] = useState('');
  const [detail, setDetail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const def = getFieldDef(field);
  const giftOptions = gifts.filter((g) => !customer.giftBudget || g.price <= customer.giftBudget);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ type, field: type === 'info' ? field : undefined, value: type === 'info' ? value : undefined, giftId: type === 'gift' ? giftId : undefined, detail });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không gửi được yêu cầu');
      setBusy(false);
    }
  }

  return (
    <div className="glass-panel" style={{ padding: 16, marginBottom: 14, border: '1px solid #b7d3da' }}>
      <strong>Gửi yêu cầu Chỉnh sửa cho MKT</strong>
      <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 10px' }}>
        MKT tiếp nhận rồi đổi trạng thái sang Đang xử lý hoặc Đã hoàn thành.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
        <label style={labelStyle}>
          Bạn muốn thay đổi gì?
          <select value={type} onChange={(e) => setType(e.target.value as ChangeType)} style={inputStyle}>
            {(Object.keys(CHANGE_TYPE_LABELS) as ChangeType[]).map((t) => <option key={t} value={t}>{CHANGE_TYPE_LABELS[t]}</option>)}
          </select>
        </label>
        {type === 'info' && (
          <>
            <label style={labelStyle}>
              Thông tin cần sửa
              <select value={field} onChange={(e) => { setField(e.target.value); setValue(''); }} style={inputStyle}>
                {INFO_REQUEST_FIELDS.map((k) => <option key={k} value={k}>{getFieldDef(k)?.label}</option>)}
              </select>
            </label>
            <label style={labelStyle}>
              Giá trị mới {def ? `(hiện tại: ${displayFieldValue(def, def.read(customer))})` : ''}
              {def?.kind === 'select' ? (
                <select value={value} onChange={(e) => setValue(e.target.value)} style={inputStyle}>
                  <option value="">— chọn —</option>
                  {def.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : (
                <input type={def?.kind === 'date' ? 'date' : def?.kind === 'email' ? 'email' : 'text'} value={value} onChange={(e) => setValue(e.target.value)} style={inputStyle} />
              )}
            </label>
          </>
        )}
        {type === 'gift' && (
          <label style={labelStyle}>
            Quà muốn đổi sang (không bắt buộc)
            <select value={giftId} onChange={(e) => setGiftId(e.target.value)} style={inputStyle}>
              <option value="">(chưa chọn, mô tả bên dưới)</option>
              {giftOptions.map((g) => <option key={g.id} value={g.id}>{g.name} · {formatVnd(g.price)}</option>)}
            </select>
          </label>
        )}
      </div>
      <label style={{ ...labelStyle, marginTop: 10 }}>
        {LABELS[type] ?? (type === 'info' ? 'Ghi chú thêm (không bắt buộc)' : 'Nội dung chi tiết')}
        <textarea rows={3} value={detail} onChange={(e) => setDetail(e.target.value)} style={{ ...inputStyle, fontFamily: 'inherit' }} />
      </label>
      {error && <p role="alert" style={{ color: 'var(--color-danger)', fontSize: 13, margin: '8px 0 0' }}>{error}</p>}
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button onClick={send} disabled={busy} style={primaryBtn}>{busy ? 'Đang gửi…' : 'Gửi yêu cầu'}</button>
        <button onClick={onCancel} style={secondaryBtn}>Hủy</button>
      </div>
    </div>
  );
}

const labelStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' };
const inputStyle: React.CSSProperties = { width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #c5d6db', fontSize: 14 };
const primaryBtn: React.CSSProperties = { padding: '8px 14px', background: 'var(--color-primary)', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontFamily: 'inherit', fontSize: 14 };
const secondaryBtn: React.CSSProperties = { padding: '8px 14px', background: '#fff', color: '#333', border: '1px solid #c5d6db', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontFamily: 'inherit', fontSize: 14 };
