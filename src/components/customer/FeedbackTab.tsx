import { useState } from 'react';
import type { GiftFeedback } from '../../types/entities';

interface Props {
  feedbacks: GiftFeedback[];
  canWrite: boolean;
  onSubmit: (input: { likes: string; dislikes: string; nextGift: string }) => Promise<void>;
}

/** "Góp ý": what the customer liked or disliked about the gift, to guide next year's choice. */
export function FeedbackTab({ feedbacks, canWrite, onSubmit }: Props) {
  const [likes, setLikes] = useState('');
  const [dislikes, setDislikes] = useState('');
  const [nextGift, setNextGift] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ likes, dislikes, nextGift });
      setLikes(''); setDislikes(''); setNextGift('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được góp ý');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {canWrite ? (
        <div className="glass-panel" style={{ padding: 16, marginBottom: 14, border: '1px solid #b7d3da' }}>
          <strong>Góp ý sau khi tặng quà</strong>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 10px' }}>
            Ghi lại phản hồi của khách để lần sau chọn quà phù hợp hơn. Góp ý mở mọi lúc, kể cả khi đã hết đợt chọn quà.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            <label style={labelStyle}>Khách thích, sở thích khác<textarea rows={3} value={likes} onChange={(e) => setLikes(e.target.value)} style={inputStyle} /></label>
            <label style={labelStyle}>Khách không thích<textarea rows={3} value={dislikes} onChange={(e) => setDislikes(e.target.value)} style={inputStyle} /></label>
            <label style={labelStyle}>Lần sau nên tặng gì<textarea rows={3} value={nextGift} onChange={(e) => setNextGift(e.target.value)} style={inputStyle} /></label>
          </div>
          {error && <p role="alert" style={{ color: 'var(--color-danger)', fontSize: 13, margin: '8px 0 0' }}>{error}</p>}
          <button onClick={send} disabled={busy} style={{ ...primaryBtn, marginTop: 12 }}>{busy ? 'Đang lưu…' : 'Gửi góp ý'}</button>
        </div>
      ) : (
        <p style={{ fontSize: 13, background: '#eef3f5', borderRadius: 8, padding: '6px 10px', color: 'var(--text-muted)' }}>BOD chỉ xem góp ý.</p>
      )}
      {feedbacks.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Chưa có góp ý nào cho khách này.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {feedbacks.map((f) => (
            <div key={f.id} style={{ background: '#fff', border: '1px solid #d5e5e9', borderRadius: 10, padding: '10px 14px' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{f.byName} · {new Date(f.createdAt).toLocaleDateString('vi-VN')}</div>
              {f.likes && <div><strong>Thích:</strong> {f.likes}</div>}
              {f.dislikes && <div><strong>Không thích:</strong> {f.dislikes}</div>}
              {f.nextGift && <div><strong>Lần sau:</strong> {f.nextGift}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const labelStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' };
const inputStyle: React.CSSProperties = { width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #c5d6db', fontSize: 14, fontFamily: 'inherit' };
const primaryBtn: React.CSSProperties = { padding: '8px 14px', background: 'var(--color-primary)', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontFamily: 'inherit', fontSize: 14 };
