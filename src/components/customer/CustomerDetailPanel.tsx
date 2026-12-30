import { useCallback, useEffect, useMemo, useState } from 'react';
import { forGroup } from '../../utils/paymentGroups';
import type { ChangeRequest, Customer, Department, Station, GiftCatalogItem, GiftFeedback, GiftPhoto, PaymentStaff } from '../../types/entities';
import { CHANGE_STATUS_LABELS, CHANGE_TYPE_LABELS } from '../../types/entities';
import { useAuth } from '../../hooks/useAuth';
import {
  canCancelGift, canChangeChosenGift, canCompleteGift, canEditCustomer, canEditReceiveDate, canGiveFeedback,
  canPickGift, canRequestChange, canUploadGiftPhoto,
} from '../../services/auth/permissions';
import { changeRequestService, summarizeRequest, type ChangeInput } from '../../services/request/changeRequestService';
import { giftFeedbackService } from '../../services/feedback/giftFeedbackService';
import { giftPhotoService } from '../../services/gift/giftPhotoService';
import { customerService } from '../../services/customer/customerService';
import { guessCategory } from '../../services/gift/giftCatalogService';
import { DETAIL_SECTIONS, displayFieldValue, getFieldDef, type FieldDef } from '../../utils/customerFields';
import { editDeadline, formatDmy, giftDate, isEditOpen, isWindowOpen, type GiftWindow } from '../../utils/giftRules';
import { cancelNote } from '../../utils/giftStatus';
import { GiftGallery } from '../gift/GiftGallery';
import { GiftImage, formatVnd } from '../gift/GiftImage';
import { ChangeRequestForm } from './ChangeRequestForm';
import { GiftProposalBox } from './GiftProposalBox';
import { GiftPickDialog } from '../gift/GiftPickDialog';
import { ImageLightbox } from '../common/ImageLightbox';
import { FeedbackTab } from './FeedbackTab';

interface Props {
  customer: Customer;
  gifts: GiftCatalogItem[];
  giftWindow: GiftWindow;
  /** "YYYY-MM-DD" — passed in (not read from the clock) so the rules are testable. */
  today: string;
  payers: PaymentStaff[];
  onUpdated: (c: Customer) => void;
  /** Called after the real photos change, so the table row can refresh its status. */
  onPhotosChanged?: () => void;
}

type Tab = 'info' | 'gift' | 'feedback';

const STATUS_STYLE: Record<ChangeRequest['status'], React.CSSProperties> = {
  new: { background: '#fff3de', color: '#a35a00' },
  processing: { background: '#e1ecfb', color: '#1d4c9a' },
  done: { background: '#d8f0e2', color: '#1d6b3f' },
};

/**
 * The dropdown under a customer row, in three tabs:
 *  - Thông tin khách hàng: all the information. MKT edits it directly; Staff
 *    and Managers press "Chỉnh sửa" to send MKT a request (open until 7 days
 *    before the gift day). Also the chosen gift, the real photo and "Hoàn thành".
 *  - Đề xuất quà tặng: the catalog gifts that fit this customer; pick one
 *    (MKT, or an appointed picker while the gift window is open).
 *  - Góp ý: what the customer liked or disliked after the gift was given.
 */
export function CustomerDetailPanel({ customer, gifts, giftWindow, today, payers, onUpdated, onPhotosChanged }: Props) {
  const { session } = useAuth();
  const [tab, setTab] = useState<Tab>('info');
  const [requests, setRequests] = useState<ChangeRequest[]>([]);
  const [photos, setPhotos] = useState<GiftPhoto[]>([]);
  const [feedbacks, setFeedbacks] = useState<GiftFeedback[]>([]);
  const [uploading, setUploading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [picking, setPicking] = useState(false);
  const [proposalGiftId, setProposalGiftId] = useState('');
  const [zoomUrl, setZoomUrl] = useState<string | null>(null);

  const direct = canEditCustomer(session);
  const canRequest = canRequestChange(session, customer);
  const editOpen = isEditOpen(customer, today);
  const windowOpen = isWindowOpen(giftWindow, today);
  const canPick = canPickGift(session, customer, windowOpen);
  const canUpload = canUploadGiftPhoto(session);
  const canChange = canChangeChosenGift(session, customer);
  const canChoose = canPick || canChange;
  const giftNames = useMemo(() => Object.fromEntries(gifts.map((g) => [g.id, g.name])), [gifts]);
  const selectedGift = gifts.find((g) => g.id === customer.giftId);
  const isGift = customer.greetingType === 'gift_visit';
  const dept = customer.department ?? 'COM';

  const loadRequests = useCallback(() => {
    changeRequestService.listForCustomer(customer.id).then(setRequests).catch(() => setRequests([]));
  }, [customer.id]);
  const loadPhotos = useCallback(() => {
    giftPhotoService.listByCustomer(customer.id).then(setPhotos).catch(() => setPhotos([]));
  }, [customer.id]);
  const loadFeedbacks = useCallback(() => {
    giftFeedbackService.listForCustomer(customer.id).then(setFeedbacks).catch(() => setFeedbacks([]));
  }, [customer.id]);
  useEffect(() => { loadRequests(); loadPhotos(); loadFeedbacks(); }, [loadRequests, loadPhotos, loadFeedbacks]);

  const giftRequests = requests.filter((r) => r.type === 'gift');
  const currentPhotos = photos.filter((p) => p.year === customer.year);
  const fail = (err: unknown, fallback: string) => setMessage({ kind: 'error', text: err instanceof Error ? err.message : fallback });
  const ok = (text: string) => setMessage({ kind: 'ok', text });

  async function saveField(def: FieldDef, raw: string) {
    const updated = await customerService.update(customer.id, def.toPatch(raw)); // throws on invalid input
    onUpdated(updated);
    ok(`Đã lưu: ${def.label}`);
  }

  async function sendRequest(input: ChangeInput) {
    if (!session) return;
    await changeRequestService.submit(session, customer, input, today);
    setShowForm(false);
    loadRequests();
    ok(input.type === 'gift' ? 'Đã gửi đề xuất quà cho MKT. Trạng thái: Mới gửi.' : 'Đã gửi yêu cầu cho MKT. Trạng thái: Mới gửi.');
  }

  async function pickGift(gift: GiftCatalogItem) {
    try {
      onUpdated(await customerService.update(customer.id, { giftId: gift.id }));
      ok(`Đã chọn "${gift.name}" cho ${customer.fullName}. Mọi người đều thấy hình quà này.`);
    } catch (err) { fail(err, 'Không chọn được quà'); }
  }

  async function clearGift() {
    if (!confirm('Bỏ quà đã chọn cho khách này?')) return;
    try {
      onUpdated(await customerService.update(customer.id, { giftId: '' }));
      ok('Đã bỏ quà đã chọn. Có thể chọn lại bất cứ lúc nào.');
    } catch (err) { fail(err, 'Không bỏ được quà'); }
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
      onPhotosChanged?.();
      ok('Đã tải ảnh thực tế lên. Bấm Hoàn thành khi quà đã tặng xong.');
    } catch (err) { fail(err, 'Không tải được ảnh'); } finally { setUploading(false); }
  }

  async function handleDeletePhoto(p: GiftPhoto) {
    if (!confirm('Xoá ảnh thực tế này?')) return;
    await giftPhotoService.delete(p);
    loadPhotos();
    onPhotosChanged?.();
  }

  async function setGiven(given: boolean) {
    try {
      onUpdated(await customerService.update(customer.id, { giftGiven: given }));
      ok(given ? `Đã Hoàn thành. Dòng của ${customer.fullName} chuyển sang màu xám.` : 'Đã mở lại.');
    } catch (err) { fail(err, 'Không cập nhật được'); }
  }

  async function setCancelled(cancelled: boolean) {
    try {
      onUpdated(await customerService.update(customer.id, { giftCancelled: cancelled, giftCancelReason: cancelled ? cancelReason.trim() || 'MKT đánh dấu không tặng quà.' : '' }));
      setCancelling(false);
      setCancelReason('');
      ok(cancelled ? 'Đã đánh dấu không tặng. Dòng khách bị gạch ngang kèm ghi chú.' : 'Đã tặng quà lại cho khách này.');
    } catch (err) { fail(err, 'Không cập nhật được'); }
  }

  async function addFeedback(input: { likes: string; dislikes: string; nextGift: string }) {
    if (!session) return;
    await giftFeedbackService.add(session, customer.id, input);
    loadFeedbacks();
    ok('Đã ghi góp ý.');
  }

  const deadline = editDeadline(customer);
  const note = direct ? null
    : canRequest ? null
      : session?.role === 'bod' ? 'Bạn chỉ xem.'
        : session?.role === 'hr' ? 'Bạn chỉ xem thông tin khách. Được tải ảnh thực tế, bấm Hoàn thành và nhập ngày nhận hàng.'
          : 'Khách này không thuộc phạm vi của bạn, bạn chỉ xem.';

  const pickReason = !isGift ? 'Khách này chỉ nhận eCard, không có quà.'
    : customer.giftCancelled ? 'Khách đã được yêu cầu không tặng quà.'
      : customer.giftGiven ? 'Quà đã tặng xong.'
        : canChoose ? ''
          : canRequest ? (editOpen ? 'Bạn đề xuất quà ở khung bên dưới, MKT sẽ xem và chọn.' : '')
          : session?.role === 'mkt' ? ''
            : (session?.giftPicker && session.department === dept)
              ? `Đợt chọn quà đã đóng (${formatDmy(giftWindow.from)} đến ${formatDmy(giftWindow.to)}), bạn chỉ xem. Muốn đổi quà hãy bấm "Chỉnh sửa" ở tab Thông tin.`
              : 'Bạn chỉ xem. Chỉ nhân sự được phòng ban chỉ định (tối đa 3 người) mới chọn quà trong đợt chọn quà. Nếu không chọn thì MKT chọn thay.';

  return (
    <div onClick={(e) => e.stopPropagation()} style={{ background: '#f6fbfc', borderTop: '1px dashed #b7d3da', padding: '16px 20px 22px', cursor: 'default', position: 'sticky', left: 0 }}>
      <div style={{ display: 'flex', gap: 6, borderBottom: '1px solid #d5e5e9', marginBottom: 14, flexWrap: 'wrap' }}>
        <TabButton on={tab === 'info'} onClick={() => setTab('info')}>Thông tin khách hàng</TabButton>
        <TabButton on={tab === 'gift'} onClick={() => setTab('gift')}>Đề xuất quà tặng ({giftRequests.length})</TabButton>
        <TabButton on={tab === 'feedback'} onClick={() => setTab('feedback')}>Góp ý ({feedbacks.length})</TabButton>
      </div>

      {message && (
        <p role="status" style={{ margin: '0 0 12px', fontSize: 14, color: message.kind === 'ok' ? '#1d6b3f' : 'var(--color-danger)' }}>{message.text}</p>
      )}

      {tab === 'info' && (
        <>
          {direct && (
            <div style={{ ...notice, background: '#eaf4f6', color: '#0b4f5c' }}>
              MKT sửa trực tiếp được mọi ô.{' '}
              {isGift && !customer.giftCancelled && !cancelling && canCancelGift(session) && (
                <button onClick={() => setCancelling(true)} style={{ ...secondaryBtn, padding: '3px 10px', marginLeft: 6 }}>Đánh dấu không tặng quà</button>
              )}
              {isGift && customer.giftCancelled && (
                <button onClick={() => setCancelled(false)} style={{ ...secondaryBtn, padding: '3px 10px', marginLeft: 6 }}>Tặng quà lại</button>
              )}
              {cancelling && (
                <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', marginLeft: 6 }}>
                  <input value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="Lý do (không bắt buộc)" style={{ ...input, width: 240, padding: '4px 8px' }} />
                  <button onClick={() => setCancelled(true)} style={{ ...primaryBtn, padding: '4px 12px' }}>Xác nhận không tặng</button>
                  <button onClick={() => setCancelling(false)} style={{ ...secondaryBtn, padding: '4px 12px' }}>Hủy</button>
                </span>
              )}
            </div>
          )}
          {!direct && canRequest && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 12 }}>
              <button onClick={() => setShowForm(true)} disabled={!editOpen} style={{ ...primaryBtn, opacity: editOpen ? 1 : 0.45, cursor: editOpen ? 'pointer' : 'not-allowed' }}>✎ Chỉnh sửa</button>
              <span style={{ ...notice, margin: 0, ...(editOpen ? null : { background: '#fff3de', color: '#a35a00' }) }}>
                {deadline && editOpen && `Gửi yêu cầu cho MKT. Mở đến hết ${formatDmy(deadline)} (7 ngày trước ngày tặng ${formatDmy(giftDate(customer)!)}).`}
                {deadline && !editOpen && `Đã khóa từ ${formatDmy(deadline)}: chỉ được chỉnh sửa tối đa 7 ngày trước ngày tặng (${formatDmy(giftDate(customer)!)}). Liên hệ trực tiếp MKT nếu khẩn.`}
                {!deadline && 'Gửi yêu cầu cho MKT.'}
              </span>
            </div>
          )}
          {note && <div style={notice}>{note}</div>}
          {showForm && canRequest && (
            <ChangeRequestForm customer={customer} gifts={gifts} onSubmit={sendRequest} onCancel={() => setShowForm(false)} />
          )}
          {isGift && customer.giftCancelled && (
            <div style={{ background: '#f0f0f0', borderRadius: 10, padding: '10px 14px', marginBottom: 12 }}>
              <strong style={{ textDecoration: 'line-through' }}>{customer.fullName}</strong>{' '}
              <span style={{ background: '#6b6b6b', color: '#fff', borderRadius: 20, padding: '2px 10px', fontSize: 12, fontWeight: 700 }}>{cancelNote(customer)}</span>
              {customer.giftCancelReason && <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>{customer.giftCancelReason}</div>}
            </div>
          )}

          {DETAIL_SECTIONS.map((s) => (
            <Section key={s.title} title={s.title}>
              {s.keys.map((k) => {
                const def = getFieldDef(k)!;
                const inline = direct || (def.adminEdits && canEditReceiveDate(session));
                return <FieldBox key={k} def={def} customer={customer} editable={!!inline} onSave={(raw) => saveField(def, raw)} />;
              })}
              {s.title === 'Phụ trách' && <PayersBox department={dept} station={customer.station} payers={payers} />}
            </Section>
          ))}

          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 16 }}>
            <div style={card}>
              <div style={cardTitle}>Hình ảnh quà đã chọn</div>
              <div style={{ maxWidth: 260 }}>
                {selectedGift ? <GiftImage gift={selectedGift} /> : <div style={{ ...emptyBox, height: 'auto', aspectRatio: '3 / 4' }}>Chưa chọn quà</div>}
              </div>
              {selectedGift && (
                <div style={{ marginTop: 8 }}>
                  <strong>{selectedGift.name}</strong>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{formatVnd(selectedGift.price)} · {selectedGift.supplier} · {selectedGift.region}</div>
                </div>
              )}
              {isGift && canChoose && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                  <button onClick={() => setPicking(true)} style={{ ...primaryBtn, padding: '6px 14px' }}>{selectedGift ? 'Đổi quà' : 'Chọn quà'}</button>
                  {selectedGift && canChange && <button onClick={clearGift} style={{ ...secondaryBtn, padding: '6px 14px', color: 'var(--color-danger)' }}>Xóa quà đã chọn</button>}
                </div>
              )}
              <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '8px 0 0' }}>Mọi người có quyền xem khách này đều thấy hình này.</p>
            </div>

            <div style={card}>
              <div style={cardTitle}>Ảnh thực tế của món quà</div>
              {currentPhotos.length === 0 ? (
                <div style={{ ...emptyBox, height: 'auto', aspectRatio: '3 / 4', maxWidth: 260 }}>Chưa có ảnh thực tế</div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
                  {currentPhotos.map((p) => (
                    <div key={p.id}>
                      <img
                        src={giftPhotoService.getImageUrl(p)}
                        alt="Ảnh thực tế của quà"
                        title="Bấm để xem ảnh lớn"
                        onClick={() => setZoomUrl(giftPhotoService.getImageUrl(p))}
                        style={{ width: '100%', aspectRatio: '3 / 4', objectFit: 'cover', borderRadius: 8, display: 'block', cursor: 'zoom-in' }}
                      />
                      {canUpload && !customer.giftGiven && (
                        <button onClick={() => handleDeletePhoto(p)} style={{ ...linkBtn, color: 'var(--color-danger)', marginTop: 4 }}>Xoá ảnh</button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {canUpload && !customer.giftGiven ? (
                <label style={{ ...primaryBtn, display: 'inline-block', marginTop: 10 }}>
                  {uploading ? 'Đang tải…' : currentPhotos.length ? 'Thêm ảnh' : 'Tải ảnh lên'}
                  <input type="file" accept="image/*" onChange={handleUpload} disabled={uploading} hidden />
                </label>
              ) : !canUpload ? (
                <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '8px 0 0' }}>Chỉ Admin hoặc MKT được tải ảnh thực tế lên.</p>
              ) : null}

              {isGift && !customer.giftCancelled && (
                <div style={{ marginTop: 12 }}>
                  {customer.giftGiven ? (
                    <>
                      <span style={{ background: '#d8f0e2', color: '#1d6b3f', borderRadius: 20, padding: '3px 12px', fontSize: 12, fontWeight: 700 }}>Đã Hoàn thành, dòng khách đã chuyển màu xám</span>
                      {canUpload && <button onClick={() => setGiven(false)} style={{ ...secondaryBtn, marginLeft: 8, padding: '4px 10px' }}>Mở lại</button>}
                    </>
                  ) : canUpload ? (
                    <>
                      <button onClick={() => setGiven(true)} disabled={!canCompleteGift(session, customer, currentPhotos.length > 0)} style={{ ...okBtn, opacity: currentPhotos.length ? 1 : 0.45, cursor: currentPhotos.length ? 'pointer' : 'not-allowed' }}>Hoàn thành</button>{' '}
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{currentPhotos.length ? 'Bấm khi quà đã tặng xong.' : 'Cần tải ảnh thực tế lên trước.'}</span>
                    </>
                  ) : null}
                </div>
              )}
            </div>
          </div>

          <Section title={`Yêu cầu chỉnh sửa của khách này (${requests.length})`}>
            {requests.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: 14, margin: 0, gridColumn: '1 / -1' }}>Chưa có yêu cầu nào.</p>
            ) : (
              requests.map((r) => (
                <div key={r.id} style={{ gridColumn: '1 / -1', background: '#fff', border: '1px solid #d5e5e9', borderRadius: 10, padding: '10px 14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <strong>{CHANGE_TYPE_LABELS[r.type]}</strong>
                    <span style={{ ...STATUS_STYLE[r.status], borderRadius: 20, padding: '2px 10px', fontSize: 12, fontWeight: 700 }}>{CHANGE_STATUS_LABELS[r.status]}</span>
                  </div>
                  <div>{summarizeRequest(r, giftNames)}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.requestedByName} · {new Date(r.createdAt).toLocaleDateString('vi-VN')}{r.handledByName ? ` · MKT: ${r.handledByName}` : ''}</div>
                </div>
              ))
            )}
          </Section>
        </>
      )}

      {tab === 'gift' && (
        <>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 14 }}>
            <div style={{ ...card, flex: '1 1 320px', display: 'flex', gap: 14 }}>
              <div style={{ flex: '0 0 72px' }}>{selectedGift ? <GiftImage gift={selectedGift} /> : <div style={{ ...emptyBox, height: 'auto', aspectRatio: '3 / 4' }}>Trống</div>}</div>
              <div style={{ minWidth: 0 }}>
                <div style={cardTitle}>Quà đang được chọn</div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>{selectedGift ? selectedGift.name : 'Chưa chọn quà'}</div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{selectedGift ? `${formatVnd(selectedGift.price)} · ${selectedGift.supplier}` : 'Chọn trong kho quà bên dưới'}</div>
              </div>
            </div>
            <div style={{ ...card, flex: '1 1 280px' }}>
              <div style={cardTitle}>Thông tin khách dùng để lọc</div>
              <div>Khu vực: <strong>{customer.station}</strong></div>
              <div>Giá trị / ngân sách: <strong>{customer.giftBudget ? formatVnd(customer.giftBudget) : '(chưa có)'}</strong></div>
              <div>Loại quà phòng ban ghi: <strong>{customer.giftSuggestion || '(chưa có)'}</strong></div>
            </div>
          </div>
          {pickReason && <div style={notice}>{pickReason}</div>}
          <GiftGallery
            customer={customer}
            gifts={gifts}
            selectedId={customer.giftId}
            canPick={canChoose || (canRequest && editOpen)}
            pickLabel={canChoose ? 'Chọn quà này' : 'Đề xuất quà này'}
            onPick={canChoose ? pickGift : (g) => { setProposalGiftId(g.id); ok(`Đã chọn "${g.name}" làm đề xuất, điền thêm nội dung rồi bấm Gửi đề xuất.`); }}
            initialCategory={guessCategory(customer.giftSuggestion)}
          />
        </>
      )}

      {tab === 'gift' && canRequest && (
        <GiftProposalBox customer={customer} gifts={gifts} giftId={proposalGiftId} onGiftChange={setProposalGiftId} open={editOpen} onSubmit={sendRequest} />
      )}
      {tab === 'gift' && giftRequests.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div style={cardTitle}>Các đề xuất quà cho khách này ({giftRequests.length})</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {giftRequests.map((r) => (
              <div key={r.id} style={{ background: '#fff', border: '1px solid #d5e5e9', borderRadius: 10, padding: '10px 14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.requestedByName} · {new Date(r.createdAt).toLocaleDateString('vi-VN')}</span>
                  <span style={{ ...STATUS_STYLE[r.status], borderRadius: 20, padding: '2px 10px', fontSize: 12, fontWeight: 700 }}>{CHANGE_STATUS_LABELS[r.status]}</span>
                </div>
                <div style={{ wordBreak: 'break-word' }}>
                  {r.giftId ? <strong>{giftNames[r.giftId] ?? '(quà đã bị xóa)'}. </strong> : null}{r.detail}
                  {r.newValue && <> <a href={r.newValue} target="_blank" rel="noopener noreferrer">Xem link sản phẩm</a></>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'feedback' && (
        <FeedbackTab feedbacks={feedbacks} canWrite={canGiveFeedback(session)} onSubmit={addFeedback} />
      )}

      {picking && (
        <GiftPickDialog
          customer={customer}
          gifts={gifts}
          onPick={pickGift}
          onClose={() => setPicking(false)}
        />
      )}
      {zoomUrl && <ImageLightbox src={zoomUrl} alt="Ảnh thực tế của quà" onClose={() => setZoomUrl(null)} />}
    </div>
  );
}

interface FieldBoxProps {
  def: FieldDef;
  customer: Customer;
  editable: boolean;
  onSave: (raw: string) => Promise<void>;
}

function FieldBox({ def, customer, editable, onSave }: FieldBoxProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const raw = def.read(customer);

  function start() { setDraft(raw); setError(null); setEditing(true); }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await onSave(draft);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ background: '#fff', border: `1px solid ${editing ? '#7fb4c0' : '#d5e5e9'}`, borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
        <span>{def.label}</span>
        {!editing && editable && <button onClick={start} style={linkBtn}>Sửa</button>}
      </div>
      {!editing ? (
        <div style={{ fontWeight: 600, wordBreak: 'break-word', color: raw ? undefined : '#9fb3b9' }}>
          {def.key === 'giftLink' && raw ? <a href={raw} target="_blank" rel="noopener noreferrer">Mở link</a> : raw ? displayFieldValue(def, raw) : '(chưa có)'}
        </div>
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
          {error && <div style={{ fontSize: 12, color: 'var(--color-danger)' }}>{error}</div>}
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={save} disabled={busy} style={primaryBtn}>{busy ? 'Đang lưu…' : 'Lưu'}</button>
            <button onClick={() => setEditing(false)} style={secondaryBtn}>Hủy</button>
          </div>
        </>
      )}
    </div>
  );
}

function PayersBox({ department, station, payers }: { department: Department; station: Station; payers: PaymentStaff[] }) {
  const list = forGroup(payers, department, station);
  return (
    <div style={{ background: '#fff', border: '1px solid #d5e5e9', borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }} title="Quản lý ở mục Nhân sự thanh toán">
      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>Nhân sự thanh toán ({department} {station})</div>
      {list.length === 0 ? (
        <span style={{ color: '#9fb3b9', fontWeight: 600 }}>(chưa có)</span>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {list.map((p) => (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 600, minWidth: 0 }}>
              <span style={{ flexShrink: 0, background: p.role === 'Chính' ? '#d8f0e2' : '#e1ecfb', color: p.role === 'Chính' ? '#1d6b3f' : '#1d4c9a', borderRadius: 20, padding: '0 8px', fontSize: 11, fontWeight: 700 }}>{p.role}</span>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}{p.phone ? ` · ${p.phone}` : ''}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', color: 'var(--color-primary)', margin: '0 0 8px' }}>{title}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10, marginBottom: 16 }}>{children}</div>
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

const notice: React.CSSProperties = { margin: '0 0 12px', fontSize: 13, color: 'var(--text-muted)', background: '#eef3f5', borderRadius: 8, padding: '6px 10px' };
const card: React.CSSProperties = { flex: '1 1 300px', background: '#fff', border: '1px solid #d5e5e9', borderRadius: 12, padding: 14, minWidth: 0 };
const cardTitle: React.CSSProperties = { fontSize: 12, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', color: 'var(--color-primary)', marginBottom: 8 };
const emptyBox: React.CSSProperties = { height: 160, borderRadius: 10, background: '#e5eef0', border: '2px dashed #b7c9ce', color: '#7d949b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600 };
const linkBtn: React.CSSProperties = { background: 'none', border: 'none', color: 'var(--color-primary)', cursor: 'pointer', fontSize: 12, fontWeight: 700, padding: 0, fontFamily: 'inherit' };
const input: React.CSSProperties = { width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #c5d6db', fontFamily: 'inherit', fontSize: 14 };
const primaryBtn: React.CSSProperties = { padding: '8px 14px', background: 'var(--color-primary)', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontFamily: 'inherit', fontSize: 14 };
const okBtn: React.CSSProperties = { ...primaryBtn, background: '#1d7a4a' };
const secondaryBtn: React.CSSProperties = { padding: '8px 14px', background: '#fff', color: '#333', border: '1px solid #c5d6db', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontFamily: 'inherit', fontSize: 14 };
