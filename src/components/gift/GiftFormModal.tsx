import { useState, type FormEvent } from 'react';
import type { GiftCatalogItem, GiftCategory, Station } from '../../types/entities';
import { GIFT_CATEGORIES } from '../../types/entities';
import { giftCatalogService } from '../../services/gift/giftCatalogService';
import { GiftImage } from './GiftImage';

interface Props {
  gift?: GiftCatalogItem | null;
  suppliers: string[];
  onClose: () => void;
  onSaved: () => void;
}

export function GiftFormModal({ gift, suppliers, onClose, onSaved }: Props) {
  const [name, setName] = useState(gift?.name ?? '');
  const [price, setPrice] = useState(gift ? String(gift.price) : '');
  const [supplier, setSupplier] = useState(gift?.supplier ?? '');
  const [category, setCategory] = useState<GiftCategory>(gift?.category ?? 'Lan');
  const [region, setRegion] = useState<Station>(gift?.region ?? 'SGN');
  const [keptImages, setKeptImages] = useState<string[]>(gift?.imagePaths ?? []);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const priceNumber = Number(price.replace(/[^\d]/g, ''));
    if (!price.trim() || !Number.isFinite(priceNumber)) { setError('Nhập giá tiền bằng số.'); return; }
    setSaving(true);
    try {
      const uploaded = await giftCatalogService.uploadImages(newFiles);
      const imagePaths = [...keptImages, ...uploaded];
      const data = { name: name.trim(), category, price: priceNumber, supplier: supplier.trim(), region, imagePaths };
      if (gift) {
        await giftCatalogService.update(gift.id, data);
        // Images the person removed in this form are deleted only after the save succeeded.
        await giftCatalogService.removeImageFiles(gift.imagePaths.filter((p) => !keptImages.includes(p)));
      } else {
        await giftCatalogService.create(data);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được mẫu quà');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={overlay}>
      <div className="glass-panel" style={{ padding: 24, width: 520, maxWidth: '94vw', maxHeight: '88vh', overflowY: 'auto' }}>
        <h2 style={{ marginTop: 0, color: 'var(--color-primary)' }}>{gift ? 'Sửa mẫu quà' : 'Thêm mẫu quà'}</h2>
        <form onSubmit={handleSubmit}>
          <Field label="Tên món quà"><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="VD: Lan hồ điệp 6 cành" style={input} /></Field>
          <Field label="Giá tiền (VND)"><input required inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="1800000" style={input} /></Field>
          <Field label="Nhà cung cấp">
            <input list="gift-suppliers" value={supplier} onChange={(e) => setSupplier(e.target.value)} style={input} />
            <datalist id="gift-suppliers">{suppliers.map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
          <div style={{ display: 'flex', gap: 10 }}>
            <Field label="Loại quà (để lọc)">
              <select value={category} onChange={(e) => setCategory(e.target.value as GiftCategory)} style={input}>
                {GIFT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Khu vực giao (station)">
              <select value={region} onChange={(e) => setRegion(e.target.value as Station)} style={input}>
                {['SGN', 'DAD', 'HAN'].map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
          </div>

          <Field label="Hình ảnh mẫu (ảnh đầu tiên là ảnh bìa)">
            {gift && keptImages.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))', gap: 8, margin: '6px 0' }}>
                {keptImages.map((path) => (
                  <div key={path}>
                    <GiftImage gift={{ name, imagePaths: [path] }} height={70} rounded={6} />
                    <button type="button" onClick={() => setKeptImages((k) => k.filter((p) => p !== path))} style={removeBtn}>Bỏ ảnh</button>
                  </div>
                ))}
              </div>
            )}
            <input type="file" multiple accept="image/*" onChange={(e) => setNewFiles(Array.from(e.target.files ?? []))} style={{ marginTop: 6 }} />
            {newFiles.length > 0 && <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>Sẽ tải lên {newFiles.length} ảnh mới khi lưu.</div>}
          </Field>

          {error && <p style={{ color: 'var(--color-danger)', fontSize: 15 }}>{error}</p>}
          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button type="button" onClick={onClose} style={secondaryBtn}>Hủy</button>
            <button type="submit" disabled={saving} style={primaryBtn}>{saving ? 'Đang lưu…' : 'Lưu mẫu quà'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label style={{ display: 'block', marginBottom: 10, fontSize: 15, flex: 1 }}>{label}{children}</label>;
}

const overlay: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 };
const input: React.CSSProperties = { width: '100%', padding: '9px 10px', marginTop: 4, borderRadius: 10, border: '1px solid #d0d7e2', fontFamily: 'inherit' };
const primaryBtn: React.CSSProperties = { flex: 1, padding: 10, background: 'var(--color-primary)', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer' };
const secondaryBtn: React.CSSProperties = { flex: 1, padding: 10, background: '#eee', color: '#333', border: 'none', borderRadius: 10, cursor: 'pointer' };
const removeBtn: React.CSSProperties = { background: 'none', border: 'none', color: 'var(--color-danger)', cursor: 'pointer', fontSize: 12, padding: 0, marginTop: 2 };
