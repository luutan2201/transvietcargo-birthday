import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Customer, EditRequest, GiftCatalogItem, GiftPhoto } from '../../types/entities';
import { useAuth } from '../../hooks/useAuth';
import { canEditCustomer, canProposeEdit, canUploadGiftPhoto } from '../../services/auth/permissions';
import { editRequestService } from '../../services/request/editRequestService';
import { giftPhotoService } from '../../services/gift/giftPhotoService';
import { DETAIL_SECTIONS, GIFT_FIELD_KEYS, displayFieldValue, getFieldDef, type FieldDef } from '../../utils/customerFields';
import { GiftPicker } from '../gift/GiftPicker';
import { GiftImage, formatVnd } from '../gift/GiftImage';
import { cancelNote } from '../../utils/giftStatus';

interface Props {
  customer: Customer;
  gifts: GiftCatalogItem[];
  onUpdated: (c: Customer) => void;
}

const STATUS_LABEL: Record<EditRequest['status'], string> = { pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Đã từ chối' };
const STATUS_STYLE: Record<EditRequest['status'], React.CSSProperties> = {
  pending: { background: '#fff3de', color: '#a35a00' },
  approved: { background: '#d8f0e2', color: '#1d6b3f' },
  rejected: { background: '#f8dede', color: '#a33b3b' },
};

/** The dropdown shown under a customer row: all their information, the gift
 * picker with the chosen gift's pictures, the real photo of the purchased
 * gift, and this customer's edit-request history. */
export function CustomerDetailPanel({ customer, gifts, onUpdated }: Props) {
  const { session } = useAuth();
  const [tab, setTab] = useState<'info' | 'requests'>('info');
  const [requests, setRequests] = useState<EditRequest[]>([]);
  const [photos, setPhotos] = useState<GiftPhoto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const direct = canEditCustomer(session, customer);
  const propose = canProposeEdit(session, customer);
  const mode: 'direct' | 'propose' | 'view' = direct ? 'direct' : propose ? 'propose' : 'view';
  const canUpload = canUploadGiftPhoto(session, customer);
  const giftNames = useMemo(() => Object.fromEntries(gifts.map((g) => [g.id, g.name])), [gifts]);
  const selectedGift = gifts.find((g) => g.id === customer.giftId);

  const loadRequests = useCallback(() => {
    editRequestService.listForCustomer(customer.id).then(setRequests).catch(() => setRequests([]));
  }, [customer.id]);
  const loadPhotos = useCallback(() => {
    giftPhotoService.listByCustomer(customer.id).then(setPhotos).catch(() => setPhotos([]));
  }, [customer.id]);
  useEffect(() => { loadRequests(); loadPhotos(); }, [loadRequests, loadPhotos]);

  const pendingCancelRequest = requests.find((r) => r.status === 'pending' && r.field === 'giftCancelled');
  const pendingGiftRequest = requests.find((r) => r.status === 'pending' && r.field === 'giftId');
  const currentPhotos = photos.filter((p) => p.year === customer.year);

  /** Shared by every field editor and the gift picker. Throws on invalid input. */
  async function submit(field: string, raw: string, reason: string) {
    if (!session) return;
    const updated = await editRequestService.submitChange(session, customer, field, raw, giftNames, reason);
    if (updated) {
      onUpdated(updated);
      setMessage({ kind: 'ok', text: 'Đã lưu.' });
    } else {
      setMessage({ kind: 'ok', text: `Đã gửi yêu cầu cho Manager ${customer.department ?? 'COM'} duyệt.` });
      loadRequests();
    }
  }

  async function pickGift(gift: GiftCatalogItem) {
    try {
      await submit('giftId', gift.id, 'Đề xuất từ kho quà');
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof Error ? err.message : 'Không chọn được quà' });
    }
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setMessage({ kind: 'error', text: 'Vui lòng chọn file ảnh (PNG/JPG).' }); return; }
    setUploading(true);
    try {
      await giftPhotoService.upload(customer.id, file, customer.year);
      loadPhotos();
      setMessage({ kind: 'ok', text: 'Đã tải ảnh thực tế lên.' });
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof Error ? err.message : 'Không tải được ảnh' });
    } finally {
      setUploading(false);
    }
  }

  async function handleDeletePhoto(p: GiftPhoto) {
    if (!confirm('Xoá ảnh thực tế này?')) return;
    await giftPhotoService.delete(p);
    loadPhotos();
  }

  const note = mode === 'view'
    ? (session?.role === 'hr'
      ? 'Bạn chỉ xem thông tin khách. Được tải ảnh thực tế của quà ở dưới.'
      : `Khách này thuộc team ${customer.department ?? 'COM'}, bạn chỉ xem.`)
    : mode === 'propose'
      ? `Bạn chỉ xem. Muốn sửa bấm "Đề xuất sửa", Manager ${customer.department ?? 'COM'} sẽ duyệt.`
      : null;

  return (
    <div onClick={(e) => e.stopPropagation()} style={{ background: '#f6fbfc', borderTop: '1px dashed #b7d3da', padding: '16px 20px 22px', cursor: 'default' }}>
      <div style={{ display: 'flex', gap: 6, borderBottom: '1px solid #d5e5e9', marginBottom: 14 }}>
        <TabButton on={tab === 'info'} onClick={() => setTab('info')}>Thông tin chi tiết</TabButton>
        <TabButton on={tab === 'requests'} onClick={() => setTab('requests')}>Yêu cầu chỉnh sửa ({requests.length})</TabButton>
      </div>

      {note && <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-muted)', background: '#eef3f5', borderRadius: 8, padding: '6px 10px' }}>{note}</p>}
      {message && (
        <p role="status" style={{ margin: '0 0 12px', fontSize: 14, color: message.kind === 'ok' ? '#1d6b3f' : 'var(--color-danger)' }}>{message.text}</p>
      )}

      {tab === 'info' ? (
        <>
          {DETAIL_SECTIONS.map((s) => (
            <Section key={s.title} title={s.title}>
              {s.keys.map((k) => <FieldBox key={k} def={getFieldDef(k)!} customer={customer} mode={mode} onSubmit={submit} />)}
            </Section>
          ))}

          {customer.greetingType === 'gift_visit' && (
            <CancelGiftBox
              customer={customer}
              mode={mode}
              pending={pendingCancelRequest}
              onSubmit={async (cancel, reason) => {
                try { await submit('giftCancelled', String(cancel), reason); }
                catch (err) { setMessage({ kind: 'error', text: err instanceof Error ? err.message : 'Không lưu được' }); }
              }}
            />
          )}

          <Section title="Quà tặng">
            <div style={{ gridColumn: '1 / -1' }}>
              <GiftPicker
                customer={customer}
                gifts={gifts}
                selected={selectedGift}
                mode={mode}
                pendingProposal={pendingGiftRequest?.newDisplay}
                onPick={pickGift}
              />
            </div>
            {GIFT_FIELD_KEYS.map((k) => <FieldBox key={k} def={getFieldDef(k)!} customer={customer} mode={mode} onSubmit={submit} />)}
          </Section>

          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            <div style={card}>
              <div style={cardTitle}>Hình ảnh quà đã chọn</div>
              {selectedGift ? (
                <>
                  <GiftImage gift={selectedGift} height={220} />
                  {selectedGift.imagePaths.length > 1 && (
                    <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                      {selectedGift.imagePaths.slice(1, 5).map((_, i) => (
                        <div key={i} style={{ flex: 1 }}><GiftImage gift={selectedGift} index={i + 1} height={60} rounded={6} /></div>
                      ))}
                    </div>
                  )}
                  <div style={{ marginTop: 8 }}>
                    <strong>{selectedGift.name}</strong>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{formatVnd(selectedGift.price)} · {selectedGift.supplier} · {selectedGift.region}</div>
                  </div>
                </>
              ) : (
                <div style={emptyBox}>Chưa chọn quà</div>
              )}
              <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '8px 0 0' }}>Mọi người có quyền xem khách này đều thấy hình này.</p>
            </div>

            <div style={card}>
              <div style={cardTitle}>Ảnh thực tế của món quà</div>
              {currentPhotos.length === 0 ? (
                <div style={emptyBox}>Chưa có ảnh thực tế</div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
                  {currentPhotos.map((p) => (
                    <div key={p.id}>
                      <a href={giftPhotoService.getImageUrl(p)} target="_blank" rel="noopener noreferrer">
                        <img src={giftPhotoService.getImageUrl(p)} alt="Ảnh thực tế của quà" style={{ width: '100%', height: 130, objectFit: 'cover', borderRadius: 8, display: 'block' }} />
                      </a>
                      {canUpload && (
                        <button onClick={() => handleDeletePhoto(p)} style={{ ...linkBtn, color: 'var(--color-danger)', marginTop: 4 }}>Xoá ảnh</button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {canUpload ? (
                <label style={{ ...primaryBtn, display: 'inline-block', marginTop: 10 }}>
                  {uploading ? 'Đang tải…' : currentPhotos.length ? 'Thêm ảnh' : 'Tải ảnh lên'}
                  <input type="file" accept="image/*" onChange={handleUpload} disabled={uploading} hidden />
                </label>
              ) : (
                <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '8px 0 0' }}>Chỉ MKT, Admin hoặc Manager của team được tải ảnh lên.</p>
              )}
            </div>
          </div>
        </>
      ) : (
        <RequestHistory requests={requests} />
      )}
    </div>
  );
}

function RequestHistory({ requests }: { requests: EditRequest[] }) {
  if (requests.length === 0) return <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Khách này chưa có yêu cầu chỉnh sửa nào.</p>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {requests.map((r) => (
        <div key={r.id} style={{ background: '#fff', border: '1px solid #d5e5e9', borderRadius: 10, padding: '10px 14px', display: 'flex', gap: 12, justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 0 }}>
            <strong>{r.fieldLabel}</strong>{' '}
            <span style={{ color: '#8a4b4b', textDecoration: 'line-through' }}>{r.oldDisplay}</span> → <strong style={{ color: '#1d6b3f' }}>{r.newDisplay}</strong>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {r.requestedByName} · {new Date(r.createdAt).toLocaleDateString('vi-VN')} · Lý do: {r.reason || '—'}
              {r.resolvedByName ? ` · Xử lý bởi ${r.resolvedByName}` : ''}
            </div>
          </div>
          <span style={{ ...STATUS_STYLE[r.status], borderRadius: 20, padding: '3px 12px', fontSize: 12, fontWeight: 700, alignSelf: 'center' }}>{STATUS_LABEL[r.status]}</span>
        </div>
      ))}
    </div>
  );
}

interface FieldBoxProps {
  def: FieldDef;
  customer: Customer;
  mode: 'direct' | 'propose' | 'view';
  onSubmit: (field: string, raw: string, reason: string) => Promise<void>;
}

function FieldBox({ def, customer, mode, onSubmit }: FieldBoxProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const raw = def.read(customer);
  const empty = !raw;
  const needsManager = def.managerFills && empty && customer.greetingType === 'gift_visit';

  function start() { setDraft(raw); setReason(''); setError(null); setEditing(true); }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await onSubmit(def.key, draft, reason);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ background: '#fff', border: `1px solid ${editing ? '#7fb4c0' : needsManager ? '#f0c27a' : '#d5e5e9'}`, borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
        <span>{def.label}</span>
        {!editing && mode !== 'view' && <button onClick={start} style={linkBtn}>{mode === 'direct' ? 'Sửa' : 'Đề xuất sửa'}</button>}
      </div>
      {!editing ? (
        <>
          <div style={{ fontWeight: 600, wordBreak: 'break-word', color: empty ? '#9fb3b9' : undefined }}>
            {def.key === 'giftLink' && raw ? <a href={raw} target="_blank" rel="noopener noreferrer">Mở link</a> : empty ? '(chưa có)' : displayFieldValue(def, raw)}
          </div>
          {needsManager && <div style={{ fontSize: 12, background: '#fff3de', color: '#a35a00', borderRadius: 6, padding: '2px 8px', width: 'fit-content' }}>Chờ Manager {customer.department ?? 'COM'} điền</div>}
        </>
      ) : (
        <>
          {def.kind === 'select' ? (
            <select value={draft} onChange={(e) => setDraft(e.target.value)} style={input}>
              {def.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ) : (
            <input
              type={def.kind === 'date' ? 'date' : def.kind === 'email' ? 'email' : def.kind === 'number' ? 'number' : 'text'}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              autoFocus
              style={input}
            />
          )}
          {mode === 'propose' && (
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Lý do thay đổi (bắt buộc)" style={input} />
          )}
          {error && <div style={{ fontSize: 12, color: 'var(--color-danger)' }}>{error}</div>}
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={save} disabled={busy} style={primaryBtn}>{busy ? 'Đang lưu…' : mode === 'direct' ? 'Lưu' : 'Gửi yêu cầu'}</button>
            <button onClick={() => setEditing(false)} style={secondaryBtn}>Hủy</button>
          </div>
        </>
      )}
    </div>
  );
}

/** Customer decided mid-year not to receive a gift. Manager/MKT do it directly;
 * Staff (the PIC) sends a request the Manager approves. */
function CancelGiftBox({ customer, mode, pending, onSubmit }: {
  customer: Customer;
  mode: 'direct' | 'propose' | 'view';
  pending?: EditRequest;
  onSubmit: (cancel: boolean, reason: string) => Promise<void>;
}) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const cancelled = !!customer.giftCancelled;
  const done = customer.giftGiven;
  if (done && !cancelled) return null;

  async function go(cancel: boolean) {
    setBusy(true);
    await onSubmit(cancel, reason);
    setBusy(false);
    setAsking(false);
    setReason('');
  }

  const needReason = mode === 'propose' || !cancelled;
  return (
    <div style={{ marginBottom: 16, border: `1px solid ${cancelled ? '#c9c9c9' : '#d5e5e9'}`, background: cancelled ? '#f0f0f0' : '#fff', borderRadius: 10, padding: '10px 12px' }}>
      {cancelled ? (
        <div>
          <strong style={{ textDecoration: 'line-through' }}>{customer.fullName}</strong>{' '}
          <span style={{ background: '#6b6b6b', color: '#fff', borderRadius: 20, padding: '2px 10px', fontSize: 12, fontWeight: 700 }}>{cancelNote(customer)}</span>
          {customer.giftCancelReason && <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>Lý do: {customer.giftCancelReason}</div>}
        </div>
      ) : (
        <div style={{ fontSize: 14, fontWeight: 600 }}>Khách giữa năm không còn tặng quà?</div>
      )}
      {pending && <div style={{ fontSize: 12, background: '#fff3de', color: '#a35a00', borderRadius: 6, padding: '2px 8px', width: 'fit-content', marginTop: 6 }}>Đang chờ Manager {customer.department ?? 'COM'} duyệt: {pending.newDisplay}</div>}
      {mode !== 'view' && !pending && (
        asking ? (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            {needReason && <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={cancelled ? 'Lý do (không bắt buộc)' : 'Lý do không tặng (bắt buộc)'} style={{ ...input, flex: '1 1 240px', width: 'auto' }} />}
            <button disabled={busy} onClick={() => go(!cancelled)} style={primaryBtn}>
              {mode === 'direct' ? (cancelled ? 'Xác nhận tiếp tục tặng' : 'Xác nhận không tặng') : 'Gửi yêu cầu'}
            </button>
            <button onClick={() => setAsking(false)} style={secondaryBtn}>Hủy</button>
          </div>
        ) : (
          <button onClick={() => setAsking(true)} style={{ ...secondaryBtn, marginTop: 8 }}>
            {cancelled ? (mode === 'direct' ? 'Tiếp tục tặng quà' : 'Đề xuất tiếp tục tặng') : (mode === 'direct' ? 'Không tặng quà' : 'Đề xuất không tặng')}
          </button>
        )
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', color: 'var(--color-primary)', margin: '0 0 8px' }}>{title}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10, marginBottom: 16 }}>{children}</div>
    </>
  );
}

function TabButton({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} style={{ border: 'none', background: 'transparent', padding: '9px 14px', fontWeight: 700, fontFamily: 'inherit', fontSize: 15, cursor: 'pointer', color: on ? 'var(--color-primary)' : 'var(--text-muted)', borderBottom: `3px solid ${on ? 'var(--color-primary)' : 'transparent'}` }}>
      {children}
    </button>
  );
}

const card: React.CSSProperties = { flex: '1 1 300px', background: '#fff', border: '1px solid #d5e5e9', borderRadius: 12, padding: 14, minWidth: 0 };
const cardTitle: React.CSSProperties = { fontSize: 12, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', color: 'var(--color-primary)', marginBottom: 8 };
const emptyBox: React.CSSProperties = { height: 160, borderRadius: 10, background: '#e5eef0', border: '2px dashed #b7c9ce', color: '#7d949b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600 };
const linkBtn: React.CSSProperties = { background: 'none', border: 'none', color: 'var(--color-primary)', cursor: 'pointer', fontSize: 12, fontWeight: 700, padding: 0, fontFamily: 'inherit' };
const input: React.CSSProperties = { width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #c5d6db', fontFamily: 'inherit', fontSize: 14 };
const primaryBtn: React.CSSProperties = { padding: '8px 14px', background: 'var(--color-primary)', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontFamily: 'inherit', fontSize: 14 };
const secondaryBtn: React.CSSProperties = { padding: '8px 14px', background: '#fff', color: '#333', border: '1px solid #c5d6db', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontFamily: 'inherit', fontSize: 14 };

