import { useCallback, useEffect, useMemo, useState } from 'react';
import { CHANGE_STATUS_LABELS, CHANGE_TYPE_LABELS, type ChangeRequest, type ChangeStatus } from '../../types/entities';
import { useAuth } from '../../hooks/useAuth';
import { canHandleRequests } from '../../services/auth/permissions';
import { changeRequestService, summarizeRequest } from '../../services/request/changeRequestService';
import { giftCatalogService } from '../../services/gift/giftCatalogService';

const STATUS_STYLE: Record<ChangeStatus, React.CSSProperties> = {
  new: { background: '#fff3de', color: '#a35a00' },
  processing: { background: '#e1ecfb', color: '#1d4c9a' },
  done: { background: '#d8f0e2', color: '#1d6b3f' },
};

type Filter = 'all' | ChangeStatus;

/**
 * "Chỉnh sửa" requests. MKT sees and handles all of them (Mới gửi → Đang xử lý →
 * Đã hoàn thành); a Manager sees their department's; Staff see their own.
 */
export default function RequestsPage() {
  const { session } = useAuth();
  const [requests, setRequests] = useState<ChangeRequest[]>([]);
  const [giftNames, setGiftNames] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<Filter>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setRequests(await changeRequestService.list());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được yêu cầu');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => {
    giftCatalogService.list().then((g) => setGiftNames(Object.fromEntries(g.map((x) => [x.id, x.name])))).catch(() => undefined);
  }, []);

  const mine = useMemo(() => {
    if (!session) return [];
    return requests.filter((r) => {
      if (session.role === 'mkt') return true;
      if (session.role === 'manager') return r.department === session.department;
      return r.requestedBy === session.id;
    });
  }, [requests, session]);

  if (!session) return null;
  const handler = canHandleRequests(session);
  const order: Record<ChangeStatus, number> = { new: 0, processing: 1, done: 2 };
  const visible = mine.filter((r) => filter === 'all' || r.status === filter).sort((a, b) => order[a.status] - order[b.status] || b.createdAt.localeCompare(a.createdAt));
  const count = (st: ChangeStatus) => mine.filter((r) => r.status === st).length;

  async function act(r: ChangeRequest, kind: 'processing' | 'done') {
    if (!session) return;
    setBusyId(r.id);
    setError(null);
    setNotice(null);
    try {
      if (kind === 'processing') {
        await changeRequestService.startProcessing(session, r);
        setNotice('Đã tiếp nhận, trạng thái: Đang xử lý.');
      } else {
        setNotice(await changeRequestService.complete(session, r));
      }
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không xử lý được yêu cầu');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <h1 style={{ marginBottom: 4 }}>{handler ? 'Yêu cầu chỉnh sửa' : session.role === 'staff' ? 'Yêu cầu của tôi' : `Yêu cầu của team ${session.department}`}</h1>
      <p style={{ margin: '0 0 14px', color: 'var(--text-muted)' }}>
        {handler
          ? 'Staff và Manager gửi yêu cầu, MKT tiếp nhận rồi cập nhật trạng thái. Khi bấm Đã hoàn thành, thay đổi có cấu trúc (sửa thông tin, đổi quà, không tặng) tự áp dụng vào khách.'
          : 'Yêu cầu gửi từ nút Chỉnh sửa trong chi tiết khách. MKT sẽ tiếp nhận và cập nhật trạng thái.'}
      </p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {([['all', `Tất cả (${mine.length})`], ['new', `${CHANGE_STATUS_LABELS.new} (${count('new')})`], ['processing', `${CHANGE_STATUS_LABELS.processing} (${count('processing')})`], ['done', `${CHANGE_STATUS_LABELS.done} (${count('done')})`]] as Array<[Filter, string]>).map(([k, label]) => (
          <button key={k} onClick={() => setFilter(k)} style={chip(filter === k)}>{label}</button>
        ))}
      </div>
      {error && <p role="alert" style={{ color: 'var(--color-danger)' }}>{error}</p>}
      {notice && <p role="status" style={{ color: '#1d6b3f' }}>{notice}</p>}
      {loading ? <p>Đang tải…</p> : visible.length === 0 ? (
        <div className="glass-panel" style={{ padding: 22, color: 'var(--text-muted)' }}>Chưa có yêu cầu nào.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {visible.map((r) => (
            <div key={r.id} className="glass-panel" style={{ padding: '14px 16px', display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ flex: '1 1 340px', minWidth: 0 }}>
                <strong>{r.customerName} · {CHANGE_TYPE_LABELS[r.type]}</strong> <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>({r.department})</span>
                <div style={{ margin: '4px 0' }}>{summarizeRequest(r, giftNames)}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Gửi bởi {r.requestedByName} · {new Date(r.createdAt).toLocaleString('vi-VN')}
                  {r.handledByName ? ` · MKT: ${r.handledByName}` : ''}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ ...STATUS_STYLE[r.status], borderRadius: 20, padding: '4px 12px', fontSize: 12, fontWeight: 700 }}>{CHANGE_STATUS_LABELS[r.status]}</span>
                {handler && r.status === 'new' && <button disabled={busyId === r.id} onClick={() => act(r, 'processing')} style={blueBtn}>Tiếp nhận · Đang xử lý</button>}
                {handler && r.status !== 'done' && <button disabled={busyId === r.id} onClick={() => act(r, 'done')} style={okBtn}>Đã hoàn thành</button>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function chip(on: boolean): React.CSSProperties {
  return { border: `1px solid ${on ? 'var(--color-primary)' : '#b7d3da'}`, background: on ? 'var(--color-primary)' : '#fff', color: on ? '#fff' : 'var(--color-primary)', borderRadius: 20, padding: '5px 14px', fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' };
}
const okBtn: React.CSSProperties = { padding: '8px 14px', background: '#1d7a4a', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontFamily: 'inherit' };
const blueBtn: React.CSSProperties = { ...okBtn, background: '#2563eb' };
