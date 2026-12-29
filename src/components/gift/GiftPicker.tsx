import { useMemo, useState } from 'react';
import type { Customer, GiftCatalogItem } from '../../types/entities';
import { GIFT_CATEGORIES } from '../../types/entities';
import { giftsForCustomer, guessCategory } from '../../services/gift/giftCatalogService';
import { GiftImage, formatVnd } from './GiftImage';

interface Props {
  customer: Customer;
  gifts: GiftCatalogItem[];
  selected?: GiftCatalogItem;
  /** MKT / Manager choose directly; Staff only propose. */
  mode: 'direct' | 'propose' | 'view';
  pendingProposal?: string;
  onPick: (gift: GiftCatalogItem) => void;
}

/** The "Quà tặng" dropdown: opens a gallery of catalog samples (filtered by
 * the customer's station and budget) and picking a sample selects it. */
export function GiftPicker({ customer, gifts, selected, mode, pendingProposal, onPick }: Props) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<string>(() => guessCategory(customer.giftSuggestion));
  const [sameStation, setSameStation] = useState(true);
  const [withinBudget, setWithinBudget] = useState(true);
  const results = useMemo(
    () => giftsForCustomer(gifts, customer, { category, sameStation, withinBudget }),
    [gifts, customer, category, sameStation, withinBudget],
  );
  const canPick = mode !== 'view';

  return (
    <div style={{ background: '#fff', border: `1px solid ${open ? '#7fb4c0' : '#d5e5e9'}`, borderRadius: 10, padding: '10px 12px' }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 6 }}>
        Quà tặng {canPick ? '(chọn từ kho quà)' : '(chỉ xem)'}
      </div>
      <button
        type="button"
        disabled={!canPick}
        onClick={() => setOpen((v) => !v)}
        style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '8px 10px', border: '1px solid #c5d6db', borderRadius: 8, background: '#fff', cursor: canPick ? 'pointer' : 'default', textAlign: 'left', fontFamily: 'inherit', fontSize: 15 }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          {selected ? (
            <>
              <span style={{ width: 40, flex: '0 0 40px' }}><GiftImage gift={selected} height={40} rounded={6} /></span>
              <strong>{selected.name}</strong>
              <span style={{ color: 'var(--text-muted)' }}>{formatVnd(selected.price)}</span>
            </>
          ) : (
            <span style={{ color: 'var(--text-muted)' }}>{canPick ? 'Chọn quà tặng: Lan, Bánh kem, Trái cây, Caravat, Rượu…' : 'Chưa chọn quà'}</span>
          )}
        </span>
        {canPick && <span>{open ? '▴' : '▾'}</span>}
      </button>
      {pendingProposal && (
        <div style={{ marginTop: 8, fontSize: 12, background: '#fff3de', color: '#a35a00', borderRadius: 6, padding: '3px 8px', width: 'fit-content' }}>
          Có đề xuất đổi quà đang chờ duyệt: {pendingProposal}
        </div>
      )}

      {open && (
        <div style={{ borderTop: '1px dashed #b7d3da', marginTop: 12, paddingTop: 12 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
            {['', ...GIFT_CATEGORIES].map((c) => (
              <button key={c || 'all'} type="button" onClick={() => setCategory(c)} style={chip(category === c)}>{c || 'Tất cả'}</button>
            ))}
            <button type="button" onClick={() => setWithinBudget((v) => !v)} style={chip(withinBudget)} title={customer.giftBudget ? `Ngân sách ${formatVnd(customer.giftBudget)}` : 'Khách chưa có ngân sách'}>Giá ≤ ngân sách</button>
            <button type="button" onClick={() => setSameStation((v) => !v)} style={chip(sameStation)}>Khu vực {customer.station}</button>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{results.length} mẫu</span>
          </div>
          {results.length === 0 && (
            <p style={{ fontSize: 14, color: 'var(--text-muted)', margin: 0 }}>
              Chưa có mẫu phù hợp. Bỏ bớt một bộ lọc, hoặc báo MKT bổ sung mẫu ở mục Quản lý quà tặng.
            </p>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 12 }}>
            {results.map((g) => {
              const chosen = g.id === selected?.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => { onPick(g); setOpen(false); }}
                  style={{ textAlign: 'left', fontFamily: 'inherit', background: '#fff', border: `2px solid ${chosen ? '#1d7a4a' : '#e0ecef'}`, borderRadius: 12, padding: 10, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}
                >
                  <GiftImage gift={g} height={96} />
                  <strong style={{ fontSize: 14 }}>{g.name}</strong>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{g.supplier} · {g.region}</span>
                  <strong style={{ color: 'var(--color-primary)' }}>{formatVnd(g.price)}</strong>
                  <span style={{ fontSize: 12, fontWeight: 700, color: chosen ? '#1d6b3f' : 'var(--color-primary)' }}>
                    {chosen ? '✓ Đang được chọn' : mode === 'direct' ? 'Bấm để chọn' : 'Bấm để đề xuất'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function chip(on: boolean): React.CSSProperties {
  return {
    border: `1px solid ${on ? 'var(--color-primary)' : '#b7d3da'}`, background: on ? 'var(--color-primary)' : '#fff', color: on ? '#fff' : 'var(--color-primary)',
    borderRadius: 20, padding: '5px 12px', fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
  };
}
