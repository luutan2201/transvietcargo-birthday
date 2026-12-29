import { useCallback, useEffect, useState } from 'react';
import type { Department, PaymentStaff, Station } from '../../types/entities';
import { useAuth } from '../../hooks/useAuth';
import { hasPermission } from '../../services/auth/permissions';
import { MIN_PAYMENT_STAFF, paymentStaffService } from '../../services/payment/paymentStaffService';
import { DepartmentBadge, DEPARTMENT_COLORS } from '../../components/common/DepartmentBadge';
import { PAYMENT_STATIONS, forGroup } from '../../utils/paymentGroups';

type Draft = { name: string; phone: string; role: 'Chính' | 'Dự phòng' };
const EMPTY: Draft = { name: '', phone: '', role: 'Chính' };

/**
 * Who pays for the gifts, per department and station:
 * COM → SGN, DAD, HAN · OPS → SGN, HAN. Each group keeps at least 2 people
 * (a main one and a backup). MKT manages, Admin views.
 */
export default function PaymentStaffPage() {
  const { session } = useAuth();
  const manage = !!session && hasPermission(session.role, 'payers.manage');
  const [list, setList] = useState<PaymentStaff[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});

  const reload = useCallback(() => {
    paymentStaffService.list().then(setList).catch((e) => setError(e instanceof Error ? e.message : 'Không tải được danh sách'));
  }, []);
  useEffect(() => { reload(); }, [reload]);

  const key = (d: Department, s: Station) => `${d}-${s}`;
  const draftOf = (d: Department, s: Station) => drafts[key(d, s)] ?? EMPTY;
  const setDraft = (d: Department, s: Station, v: Draft) => setDrafts((prev) => ({ ...prev, [key(d, s)]: v }));

  async function add(department: Department, station: Station) {
    if (!session) return;
    setError(null);
    try {
      await paymentStaffService.add(session, { department, station, ...draftOf(department, station) });
      setDraft(department, station, EMPTY);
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
      <p style={{ margin: '0 0 6px', color: 'var(--text-muted)' }}>
        Mỗi nhóm phòng ban và khu vực có ít nhất {MIN_PAYMENT_STAFF} người phụ trách thanh toán quà (1 Chính, 1 Dự phòng). {manage ? 'Chỉ MKT thêm hoặc xóa.' : 'Bạn chỉ xem.'}
      </p>
      <p style={{ margin: '0 0 18px', fontSize: 13, color: 'var(--text-muted)' }}>COM có 3 khu vực: SGN, DAD, HAN. OPS có 2 khu vực: SGN, HAN. Khách thuộc nhóm nào thì chi tiết khách hiện nhân sự của nhóm đó.</p>
      {error && <p role="alert" style={{ color: 'var(--color-danger)' }}>{error}</p>}

      {(['COM', 'OPS'] as const).map((dept) => {
        const color = DEPARTMENT_COLORS[dept];
        return (
          <section key={dept} style={{ marginBottom: 26 }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '0 0 10px' }}>
              <DepartmentBadge department={dept} />
              <span>{dept === 'COM' ? 'COM (SGN · DAD · HAN)' : 'OPS (SGN · HAN)'}</span>
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14 }}>
              {PAYMENT_STATIONS[dept].map((station) => {
                const members = forGroup(list, dept, station);
                const draft = draftOf(dept, station);
                const enough = members.length >= MIN_PAYMENT_STAFF;
                return (
                  <div key={station} className="glass-panel" style={{ padding: 16, borderTop: `4px solid ${color.accent}`, display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong style={{ fontSize: 18 }}>{dept} · {station}</strong>
                      <span style={{ fontSize: 12, fontWeight: 700, borderRadius: 20, padding: '2px 10px', background: enough ? '#d8f0e2' : '#fff3de', color: enough ? '#1d6b3f' : '#a35a00', whiteSpace: 'nowrap' }}>
                        {enough ? `Đủ ${members.length} người` : `${members.length}/${MIN_PAYMENT_STAFF}, cần thêm`}
                      </span>
                    </div>
                    {members.length === 0 && <div style={{ color: '#9fb3b9', fontSize: 14 }}>(chưa có ai)</div>}
                    {members.map((m) => (
                      <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 0', borderTop: '1px solid #e3eef1', minWidth: 0 }}>
                        <span style={{ flexShrink: 0, borderRadius: 20, padding: '1px 9px', fontSize: 11, fontWeight: 700, background: m.role === 'Chính' ? '#d8f0e2' : '#e1ecfb', color: m.role === 'Chính' ? '#1d6b3f' : '#1d4c9a' }}>{m.role}</span>
                        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 }}>{m.name}{m.phone ? <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}> · {m.phone}</span> : null}</span>
                        {manage && <button onClick={() => remove(m)} style={{ background: 'none', border: 'none', color: 'var(--color-danger)', cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 }}>Xóa</button>}
                      </div>
                    ))}
                    {manage && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4, paddingTop: 10, borderTop: '1px dashed #b7d3da' }}>
                        <input placeholder="Họ tên" value={draft.name} onChange={(e) => setDraft(dept, station, { ...draft, name: e.target.value })} style={{ ...inp, flex: '2 1 120px' }} />
                        <input placeholder="Số điện thoại" value={draft.phone} onChange={(e) => setDraft(dept, station, { ...draft, phone: e.target.value })} style={{ ...inp, flex: '2 1 110px' }} />
                        <select value={draft.role} onChange={(e) => setDraft(dept, station, { ...draft, role: e.target.value as Draft['role'] })} style={{ ...inp, flex: '1 1 90px' }}>
                          <option>Chính</option><option>Dự phòng</option>
                        </select>
                        <button onClick={() => add(dept, station)} style={{ padding: '8px 14px', background: 'var(--color-primary)', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Thêm</button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
const inp: React.CSSProperties = { padding: '8px 10px', borderRadius: 8, border: '1px solid #c5d6db', fontSize: 14, fontFamily: 'inherit', minWidth: 0 };
