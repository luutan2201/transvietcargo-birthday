import { useMemo, useState } from 'react';
import type { Customer, GiftCatalogItem } from '../../types/entities';
import { GIFT_CATEGORIES } from '../../types/entities';
import { giftsForCustomer } from '../../services/gift/giftCatalogService';
import { GiftImage, formatVnd } from './GiftImage';

interface Props {
  customer: Customer;
  gifts: GiftCatalogItem[];
  selectedId?: string;
  /** Show the "Chọn quà này" buttons. Without it the gallery is view-only. */
  canPick: boolean;
  onPick: (gift: GiftCatalogItem) => void;
  /** Default category filter, e.g. guessed from the department's note. */
  initialCategory?: string;
  /** Text of the card button; defaults to "Chọn quà này". */
  pickLabel?: string;
}

/**
 * The catalog gallery for one customer: category chips, "Giá ≤ giá trị"
 * and "Khu vực" filters, and a card per gift (picture, name, supplier,
 * price). Used both in the "Đề xuất quà tặng" tab and in the Chọn quà dialog.
 */
export function GiftGallery({ customer, gifts, selectedId, canPick, onPick, initialCategory = '', pickLabel = 'Chọn quà này' }: Props) {
  const [category, setCategory] = useState<string>(initialCategory);
  const [sameStation, setSameStation] = useState(false);
  const [withinBudget, setWithinBudget] = useState(false);
  const results = useMemo(
    () => giftsForCustomer(gifts, customer, { category, sameStation, withinBudget }),
    [gifts, customer, category, sameStation, withinBudget],
  );

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        {['', ...GIFT_CATEGORIES].map((c) => (
          <button key={c || 'all'} type="button" onClick={() => setCategory(c)} style={chip(category === c)}>{c || 'Tất cả loại'}</button>
        ))}
        <button type="button" onClick={() => setWithinBudget((v) => !v)} style={chip(withinBudget)}>
          Giá ≤ {customer.giftBudget ? formatVnd(customer.giftBudget) : 'giá trị'}
        </button>
        <button type="button" onClick={() => setSameStation((v) => !v)} style={chip(sameStation)}>Khu vực {customer.station}</button>
        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{results.length} phương án</span>
      </div>
      {results.length === 0 && (
        <p style={{ fontSize: 14, color: 'var(--text-muted)', margin: 0 }}>
          Chưa có mẫu phù hợp. Bỏ bớt một bộ lọc, hoặc báo MKT / Admin bổ sung mẫu ở mục Quản lý quà tặng.
        </p>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 12 }}>
        {results.map((g) => {
          const chosen = g.id === selectedId;
          return (
            <div key={g.id} style={{ background: '#fff', border: `2px solid ${chosen ? '#1d7a4a' : '#e0ecef'}`, borderRadius: 12, padding: 10, display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
              <GiftImage gift={g} />
              <strong style={{ fontSize: 14 }}>{g.name}</strong>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{g.supplier} · {g.region}</span>
              <strong style={{ color: 'var(--color-primary)' }}>{formatVnd(g.price)}</strong>
              {canPick ? (
                <button
                  type="button"
                  disabled={chosen}
                  onClick={() => onPick(g)}
                  style={{ ...pickBtn, ...(chosen ? { background: '#e3f4ea', color: '#1d6b3f', cursor: 'default' } : null) }}
                >
                  {chosen ? '✓ Đang được chọn' : pickLabel}
                </button>
              ) : chosen ? (
                <span style={{ fontSize: 12, fontWeight: 700, color: '#1d6b3f' }}>✓ Đang được chọn</span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const pickBtn: React.CSSProperties = { padding: '7px 10px', border: 'none', borderRadius: 8, background: 'var(--color-primary)', color: '#fff', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13 };

function chip(on: boolean): React.CSSProperties {
  return {
    border: `1px solid ${on ? 'var(--color-primary)' : '#b7d3da'}`, background: on ? 'var(--color-primary)' : '#fff', color: on ? '#fff' : 'var(--color-primary)',
    borderRadius: 20, padding: '5px 12px', fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
  };
}
