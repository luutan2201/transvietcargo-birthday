import { useCallback, useEffect, useMemo, useState } from 'react';
import type { GiftCatalogItem } from '../../types/entities';
import { GIFT_CATEGORIES } from '../../types/entities';
import { useAuth } from '../../hooks/useAuth';
import { hasPermission } from '../../services/auth/permissions';
import { filterGifts, giftCatalogService } from '../../services/gift/giftCatalogService';
import { GiftImage, formatVnd } from '../../components/gift/GiftImage';
import { GiftWindowPanel } from '../../components/gift/GiftWindowPanel';
import { GiftFormModal } from '../../components/gift/GiftFormModal';

const PRICE_RANGES: Array<{ value: string; label: string; min?: number; max?: number }> = [
  { value: '', label: 'Mọi mức giá' },
  { value: 'lt1', label: 'Dưới 1 triệu', max: 999_999 },
  { value: '1-2', label: '1 – 2 triệu', min: 1_000_000, max: 2_000_000 },
  { value: 'gt2', label: 'Trên 2 triệu', min: 2_000_001 },
];

export default function GiftCatalogPage() {
  const { session } = useAuth();
  const canManage = !!session && hasPermission(session.role, 'gifts.manage');
  const [gifts, setGifts] = useState<GiftCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [region, setRegion] = useState('');
  const [supplier, setSupplier] = useState('');
  const [priceRange, setPriceRange] = useState('');
  const [editing, setEditing] = useState<GiftCatalogItem | null | undefined>(undefined);

  const reload = useCallback(async () => {
    try {
      setGifts(await giftCatalogService.list());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được kho quà');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { reload(); }, [reload]);

  const suppliers = useMemo(() => Array.from(new Set(gifts.map((g) => g.supplier).filter(Boolean))).sort(), [gifts]);
  const range = PRICE_RANGES.find((r) => r.value === priceRange);
  const shown = filterGifts(gifts, { query, category, region, supplier, minPrice: range?.min, maxPrice: range?.max });

  async function handleDelete(g: GiftCatalogItem) {
    if (!confirm(`Xoá mẫu quà "${g.name}"? Khách đang chọn mẫu này sẽ trở về trạng thái chưa chọn quà.`)) return;
    try {
      await giftCatalogService.remove(g);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không xoá được');
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 10 }}>
        <h1 style={{ margin: 0 }}>Quản lý quà tặng <span style={{ fontSize: 15, fontWeight: 500, color: 'var(--text-muted)' }}>· {shown.length} mẫu{canManage ? '' : ' · chỉ xem'}</span></h1>
        {canManage && <button onClick={() => setEditing(null)} style={primaryBtn}>+ Thêm mẫu quà</button>}
      </div>

      <GiftWindowPanel />

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '16px 0 10px' }}>
        <input placeholder="Tìm tên quà, nhà cung cấp…" value={query} onChange={(e) => setQuery(e.target.value)} style={{ width: 260, padding: 10, borderRadius: 10, border: '1px solid #d0d7e2' }} />
        <select value={region} onChange={(e) => setRegion(e.target.value)} style={selectStyle}>
          <option value="">Mọi khu vực</option>
          {['SGN', 'HAN', 'DAD'].map((r) => <option key={r}>{r}</option>)}
        </select>
        <select value={supplier} onChange={(e) => setSupplier(e.target.value)} style={selectStyle}>
          <option value="">Mọi nhà cung cấp</option>
          {suppliers.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select value={priceRange} onChange={(e) => setPriceRange(e.target.value)} style={selectStyle}>
          {PRICE_RANGES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        {['', ...GIFT_CATEGORIES].map((c) => (
          <button key={c || 'all'} onClick={() => setCategory(c)} style={chip(category === c)}>{c || 'Tất cả loại'}</button>
        ))}
      </div>

      {error && <p style={{ color: 'var(--color-danger)' }}>{error}</p>}
      {loading ? <p>Đang tải…</p> : shown.length === 0 ? (
        <div className="glass-panel" style={{ padding: 22, color: 'var(--text-muted)' }}>
          {gifts.length === 0 ? (canManage ? 'Kho quà đang trống. Bấm "Thêm mẫu quà" để bắt đầu.' : 'Kho quà đang trống, MKT hoặc Admin sẽ bổ sung mẫu.') : 'Không có mẫu quà nào khớp bộ lọc.'}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 14 }}>
          {shown.map((g) => (
            <div key={g.id} className="glass-panel" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
              <GiftImage gift={g} height={150} />
              {g.imagePaths.length > 1 && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{g.imagePaths.length} ảnh</div>}
              <strong>{g.name}</strong>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ color: 'var(--color-primary)' }}>{formatVnd(g.price)}</strong>
                <span style={{ background: '#e3f1f4', color: '#0b4f5c', borderRadius: 8, padding: '2px 8px', fontSize: 12, fontWeight: 700 }}>{g.region}</span>
              </div>
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{g.category} · {g.supplier || 'Chưa có NCC'}</span>
              {canManage && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={() => setEditing(g)} style={ghostBtn}>Sửa</button>
                  <button onClick={() => handleDelete(g)} style={{ ...ghostBtn, color: 'var(--color-danger)', borderColor: '#e3b4b4' }}>Xoá</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {editing !== undefined && (
        <GiftFormModal gift={editing} suppliers={suppliers} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); reload(); }} />
      )}
    </div>
  );
}

function chip(on: boolean): React.CSSProperties {
  return { border: `1px solid ${on ? 'var(--color-primary)' : '#b7d3da'}`, background: on ? 'var(--color-primary)' : '#fff', color: on ? '#fff' : 'var(--color-primary)', borderRadius: 20, padding: '6px 14px', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' };
}
const selectStyle: React.CSSProperties = { padding: 10, borderRadius: 10, border: '1px solid #d0d7e2' };
const primaryBtn: React.CSSProperties = { padding: '10px 16px', background: 'var(--color-primary)', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer' };
const ghostBtn: React.CSSProperties = { flex: 1, padding: '7px 10px', background: '#fff', border: '1px solid #c5d6db', borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600 };
