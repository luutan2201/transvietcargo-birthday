import { useCallback, useEffect, useState } from 'react';
import type { EditRequest } from '../../types/entities';
import { useAuth } from '../../hooks/useAuth';
import { canResolveRequest } from '../../services/auth/permissions';
import { editRequestService } from '../../services/request/editRequestService';

const STATUS_LABEL: Record<EditRequest['status'], string> = { pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Đã từ chối' };
const STATUS_STYLE: Record<EditRequest['status'], React.CSSProperties> = {
  pending: { background: '#fff3de', color: '#a35a00' },
  approved: { background: '#d8f0e2', color: '#1d6b3f' },
  rejected: { background: '#f8dede', color: '#a33b3b' },
};

/** Staff see their own requests; a Manager sees (and resolves) their
 * department's; MKT sees and resolves everything. */
export default function RequestsPage() {
  const { session } = useAuth();
  const [requests, setRequests] = useState<EditRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setRequests(await editRequestService.list());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được yêu cầu');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { reload(); }, [reload]);

  if (!session) return null;
  const visible = requests
    .filter((r) => {
      if (session.role === 'mkt') return true;
      if (session.role === 'manager') return r.department === session.department;
      return r.requestedBy === session.id; // staff: only their own
    })
    .sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending'));
  const pending = visible.filter((r) => r.status === 'pending').length;

  async function resolve(r: EditRequest, approve: boolean) {
    if (!session) return;
    setBusyId(r.id);
    setError(null);
    try {
      if (approve) await editRequestService.approve(session, r);
      else await editRequestService.reject(session, r);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không xử lý được yêu cầu');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <h1 style={{ marginBottom: 4 }}>{session.role === 'staff' ? 'Yêu cầu của tôi' : 'Yêu cầu chỉnh sửa'}</h1>
      <p style={{ margin: '0 0 16px', color: 'var(--text-muted)' }}>
        {pending} đang chờ duyệt{session.role === 'manager' ? ` · team ${session.department}` : ''}
      </p>
      {error && <p style={{ color: 'var(--color-danger)' }}>{error}</p>}
      {loading ? <p>Đang tải…</p> : visible.length === 0 ? (
        <div className="glass-panel" style={{ padding: 22, color: 'var(--text-muted)' }}>Chưa có yêu cầu nào.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {visible.map((r) => (
            <div key={r.id} className="glass-panel" style={{ padding: '14px 16px', display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ flex: '1 1 340px', minWidth: 0 }}>
                <strong>{r.customerName} · {r.fieldLabel}</strong> <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>({r.department})</span>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '4px 0' }}>
                  <span style={{ color: '#8a4b4b', textDecoration: 'line-through' }}>{r.oldDisplay}</span>
                  <span>→</span>
                  <strong style={{ color: '#1d6b3f' }}>{r.newDisplay}</strong>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Lý do: {r.reason || '—'} · Gửi bởi {r.requestedByName} · {new Date(r.createdAt).toLocaleString('vi-VN')}
                  {r.resolvedByName ? ` · Xử lý bởi ${r.resolvedByName}` : ''}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span style={{ ...STATUS_STYLE[r.status], borderRadius: 20, padding: '4px 12px', fontSize: 12, fontWeight: 700 }}>{STATUS_LABEL[r.status]}</span>
                {r.status === 'pending' && canResolveRequest(session, r.department) && (
                  <>
                    <button disabled={busyId === r.id} onClick={() => resolve(r, true)} style={okBtn}>Duyệt</button>
                    <button disabled={busyId === r.id} onClick={() => resolve(r, false)} style={noBtn}>Từ chối</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const okBtn: React.CSSProperties = { padding: '8px 14px', background: '#1d7a4a', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700 };
const noBtn: React.CSSProperties = { padding: '8px 14px', background: '#fff', color: '#b23b3b', border: '1px solid #e3b4b4', borderRadius: 8, cursor: 'pointer', fontWeight: 700 };
