import { useCallback, useEffect, useState } from 'react';
import type { Department, PaymentStaff } from '../../types/entities';
import { useAuth } from '../../hooks/useAuth';
import { hasPermission } from '../../services/auth/permissions';
import { MIN_PAYMENT_STAFF, paymentStaffService } from '../../services/payment/paymentStaffService';
import { DepartmentBadge } from '../../components/common/DepartmentBadge';

/** Who pays for the gifts in each department: a main person and a backup (at least 2 per department). MKT manages, Admin views. */
export default function PaymentStaffPage() {
  const { session } = useAuth();
  const manage = !!session && hasPermission(session.role, 'payers.manage');
  const [list, setList] = useState<PaymentStaff[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ department: Department; name: string; phone: string; role: 'Chính' | 'Dự phòng' }>({ department: 'COM', name: '', phone: '', role: 'Chính' });

  const reload = useCallback(() => {
    paymentStaffService.list().then(setList).catch((e) => setError(e instanceof Error ? e.message : 'Không tải được danh sách'));
  }, []);
  useEffect(() => { reload(); }, [reload]);

  async function add() {
    if (!session) return;
    setError(null);
    try {
      await paymentStaffService.add(session, draft);
      setDraft({ ...draft, name: '', phone: '' });
      reload();
    } catch (e) { setError(e instanceof Error ? e.message : 'Không thêm được'); }
  }
  async function remove(m: PaymentStaff) {
    if (!session) return;
    setError(null);
    try {
      await paymentStaffService.remove(session, m, list);
      reload();
    } catch (e) { setError(e instanceof Error ? e.message : 'Không xóa được'); }
  }

  return (
    <div>
      <h1 style={{ marginBottom: 4 }}>Nhân sự thanh toán</h1>
      <p style={{ margin: '0 0 16px', color: 'var(--text-muted)' }}>
        Mỗi phòng ban có ít nhất {MIN_PAYMENT_STAFF} người phụ trách thanh toán quà (Chính và Dự phòng). {manage ? 'Chỉ MKT thêm hoặc xóa.' : 'Bạn chỉ xem.'}
      </p>
      {error && <p role="alert" style={{ color: 'var(--color-danger)' }}>{error}</p>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
        {(['COM', 'OPS'] as const).map((d) => {
          const members = list.filter((p) => p.department === d);
          return (
            <div key={d} className="glass-panel" style={{ padding: 18 }}>
              <h2 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><DepartmentBadge department={d} /> {members.length} người</h2>
              {members.length < MIN_PAYMENT_STAFF && <p style={{ color: '#a35a00', fontSize: 13 }}>Cần thêm người, tối thiểu {MIN_PAYMENT_STAFF}.</p>}
              {members.map((m) => (
                <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '8px 0', borderTop: '1px solid #e3eef1' }}>
                  <span><strong>{m.name}</strong>{m.phone ? ` · ${m.phone}` : ''} <span style={{ fontSize: 12, fontWeight: 700, color: m.role === 'Chính' ? '#1d6b3f' : '#1d4c9a' }}>{m.role}</span></span>
                  {manage && <button onClick={() => remove(m)} style={{ background: 'none', border: 'none', color: 'var(--color-danger)', cursor: 'pointer', fontFamily: 'inherit' }}>Xóa</button>}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {manage && (
        <div className="glass-panel" style={{ padding: 18, marginTop: 16, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label style={lab}>Phòng ban
            <select value={draft.department} onChange={(e) => setDraft({ ...draft, department: e.target.value as Department })} style={inp}><option>COM</option><option>OPS</option></select>
          </label>
          <label style={lab}>Họ tên<input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} style={inp} /></label>
          <label style={lab}>Số điện thoại<input value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} style={inp} /></label>
          <label style={lab}>Vai trò
            <select value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value as 'Chính' | 'Dự phòng' })} style={inp}><option>Chính</option><option>Dự phòng</option></select>
          </label>
          <button onClick={add} style={{ padding: '9px 16px', background: 'var(--color-primary)', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Thêm</button>
        </div>
      )}
    </div>
  );
}
const lab: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' };
const inp: React.CSSProperties = { padding: '8px 10px', borderRadius: 8, border: '1px solid #c5d6db', fontSize: 14, fontFamily: 'inherit' };
