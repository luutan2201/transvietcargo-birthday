import { useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { giftWindowService } from '../../services/gift/giftWindowService';
import { DEFAULT_GIFT_WINDOW } from '../../data/repositories/GiftWindowRepository';
import { formatDmy, isWindowOpen, todayIso, type GiftWindow } from '../../utils/giftRules';

/** The period in which departments choose gifts for next year. Everyone sees it; only MKT edits it. */
export function GiftWindowPanel() {
  const { session } = useAuth();
  const [win, setWin] = useState<GiftWindow>(DEFAULT_GIFT_WINDOW);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const canEdit = session?.role === 'mkt';
  useEffect(() => { giftWindowService.get().then(setWin); }, []);

  async function save() {
    if (!session) return;
    try {
      await giftWindowService.save(session, win);
      setMsg({ ok: true, text: 'Đã lưu thời hạn chọn quà.' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Không lưu được' });
    }
  }

  const open = isWindowOpen(win, todayIso());
  return (
    <div className="glass-panel" style={{ padding: 14, marginTop: 14, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
      <strong>Thời hạn chọn quà</strong>
      <span style={{ fontSize: 13, fontWeight: 700, color: open ? '#1d6b3f' : 'var(--text-muted)' }}>{open ? 'Đang mở' : 'Đang đóng'}</span>
      {canEdit ? (
        <>
          <label style={lab}>Từ <input type="date" value={win.from} onChange={(e) => setWin({ ...win, from: e.target.value })} style={inp} /></label>
          <label style={lab}>Đến <input type="date" value={win.to} onChange={(e) => setWin({ ...win, to: e.target.value })} style={inp} /></label>
          <button onClick={save} style={{ padding: '7px 14px', background: 'var(--color-primary)', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Lưu</button>
        </>
      ) : (
        <span>{formatDmy(win.from)} đến {formatDmy(win.to)}</span>
      )}
      {msg && <span role="status" style={{ fontSize: 13, color: msg.ok ? '#1d6b3f' : 'var(--color-danger)' }}>{msg.text}</span>}
      <span style={{ fontSize: 12, color: 'var(--text-muted)', flexBasis: '100%' }}>Trong thời hạn này, người chọn quà của từng phòng ban (tối đa 3 người) chọn quà cho khách phòng mình. MKT luôn chọn được.</span>
    </div>
  );
}
const lab: React.CSSProperties = { display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 };
const inp: React.CSSProperties = { padding: '6px 8px', borderRadius: 8, border: '1px solid #c5d6db', fontFamily: 'inherit' };
