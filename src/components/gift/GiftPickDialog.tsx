import type { Customer, GiftCatalogItem } from '../../types/entities';
import { GiftGallery } from './GiftGallery';
import { guessCategory } from '../../services/gift/giftCatalogService';
import { DepartmentBadge } from '../common/DepartmentBadge';

interface Props {
  customer: Customer;
  gifts: GiftCatalogItem[];
  /** Customers of this department that already have a gift / all that need one. */
  picked?: number;
  total?: number;
  /** The next customer without a gift, if any. */
  next?: Customer;
  onPick: (gift: GiftCatalogItem) => void;
  onClose: () => void;
  onNext?: (customer: Customer) => void;
}

/**
 * The "Chọn quà" dialog opened from a customer's row: shows the gifts that
 * fit this customer's value and station with their pictures. Pick one, press
 * "Xong" to leave, or "Xong và chọn khách tiếp theo" to move on.
 */
export function GiftPickDialog({ customer, gifts, picked, total, next, onPick, onClose, onNext }: Props) {
  const selected = gifts.find((g) => g.id === customer.giftId);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chọn quà cho ${customer.fullName}`}
      style={{ position: 'fixed', inset: 0, background: 'rgba(15,40,48,0.55)', zIndex: 50, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '24px 16px', overflow: 'auto' }}
    >
      <div style={{ background: '#fff', borderRadius: 16, padding: 20, width: 'min(980px, 100%)', boxShadow: '0 12px 40px rgba(0,0,0,0.3)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>CHỌN QUÀ CHO KHÁCH</div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>{customer.fullName}</div>
            <div style={{ fontSize: 14, color: 'var(--text-muted)', display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span>{customer.company}{customer.position ? ` · ${customer.position}` : ''}</span>
              <DepartmentBadge department={customer.department} />
              <span>· {customer.station} · Giá trị <strong>{customer.giftBudget ? customer.giftBudget.toLocaleString('vi-VN') : 'chưa có'}</strong>{customer.giftSuggestion ? ` · Loại quà phòng ban ghi: ${customer.giftSuggestion}` : ''}</span>
            </div>
          </div>
          {picked !== undefined && total !== undefined && (
            <div style={{ fontSize: 14, color: 'var(--text-muted)', textAlign: 'right' }}>
              Team {customer.department ?? 'COM'}: đã chọn <strong>{picked}/{total}</strong> khách
            </div>
          )}
        </div>

        {selected && <p style={{ margin: '0 0 10px', fontSize: 14, color: '#1d6b3f' }}>Đang chọn: <strong>{selected.name}</strong></p>}
        <GiftGallery
          key={customer.id}
          customer={customer}
          gifts={gifts}
          selectedId={customer.giftId}
          canPick
          onPick={onPick}
          initialCategory={guessCategory(customer.giftSuggestion)}
        />

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16, justifyContent: 'flex-end', alignItems: 'center' }}>
          <button type="button" onClick={onClose} style={ghostBtn}>Xong</button>
          {next && onNext ? (
            <button type="button" onClick={() => onNext(next)} style={primaryBtn}>Xong và chọn cho khách tiếp theo: {next.fullName} ▸</button>
          ) : onNext ? (
            <span style={{ fontSize: 13, fontWeight: 700, color: '#1d6b3f' }}>Không còn khách nào chưa có quà</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

const primaryBtn: React.CSSProperties = { padding: '9px 16px', border: 'none', borderRadius: 8, background: 'var(--color-primary)', color: '#fff', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' };
const ghostBtn: React.CSSProperties = { padding: '9px 16px', border: '1px solid #c5d6db', borderRadius: 8, background: '#fff', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' };
