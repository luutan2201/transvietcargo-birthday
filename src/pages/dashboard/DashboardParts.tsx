import { PieChart, Pie, Cell, Legend, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import type { Customer, GiftCatalogItem } from '../../types/entities';
import { giftStatus, isFinished, type StatusTone } from '../../utils/giftStatus';
import { DepartmentBadge } from '../../components/common/DepartmentBadge';
import { GiftImage, formatVnd } from '../../components/gift/GiftImage';

const COMPLETED_COLOR = '#4CAF50';
const REMAINING_COLOR = '#F44336';
const ECARD_COLOR = '#4CAF50';
const GIFT_COLOR = '#2563EB';

export function StatCard({ icon, iconBg, iconColor, label, value, hint }: { icon: string; iconBg: string; iconColor: string; label: string; value: number | string; hint?: string }) {
  return (
    <div className="glass-panel" style={{ padding: 22 }}>
      <div style={{ width: 44, height: 44, borderRadius: 14, background: iconBg, color: iconColor, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, marginBottom: 14 }}>
        {icon}
      </div>
      <div style={{ fontSize: 14, color: 'var(--text-secondary)', fontWeight: 500, marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 30, fontWeight: 800, color: 'var(--text-main)' }}>{value}</div>
      {hint && <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{hint}</div>}
    </div>
  );
}

export function StatGrid({ children }: { children: React.ReactNode }) {
  return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 18, marginBottom: 28 }}>{children}</div>;
}

export function ProgressDonut({ customers, title }: { customers: Customer[]; title: string }) {
  const completed = customers.filter(isFinished).length;
  const data = [{ name: 'Đã hoàn thành', value: completed }, { name: 'Còn lại', value: customers.length - completed }];
  return (
    <div className="glass-panel" style={{ padding: 22, flex: '1 1 320px', minWidth: 0 }}>
      <h2 style={{ marginBottom: 8 }}>{title}</h2>
      {customers.length === 0 ? <p>Chưa có dữ liệu.</p> : (
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={80} paddingAngle={2}>
              <Cell fill={COMPLETED_COLOR} />
              <Cell fill={REMAINING_COLOR} />
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      )}
      <p style={{ textAlign: 'center', fontSize: 13 }}>
        {completed}/{customers.length} đã hoàn thành · {customers.filter((c) => c.greetingType === 'ecard_only').length} eCard only · {customers.filter((c) => c.greetingType === 'gift_visit').length} gift visit
      </p>
    </div>
  );
}

export function StationBars({ customers }: { customers: Customer[] }) {
  const data = (['SGN', 'DAD', 'HAN'] as const).map((station) => ({
    station,
    'eCard only': customers.filter((c) => c.station === station && c.greetingType === 'ecard_only').length,
    'Gift visit': customers.filter((c) => c.station === station && c.greetingType === 'gift_visit').length,
  }));
  return (
    <div className="glass-panel" style={{ padding: 22, flex: '1.3 1 380px', minWidth: 0 }}>
      <h2 style={{ marginBottom: 8 }}>Phân bổ theo Station</h2>
      {customers.length === 0 ? <p>Chưa có dữ liệu.</p> : (
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="station" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Legend />
            <Bar dataKey="eCard only" fill={ECARD_COLOR} radius={[6, 6, 0, 0]} />
            <Bar dataKey="Gift visit" fill={GIFT_COLOR} radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

export function ChartsRow({ customers, donutTitle }: { customers: Customer[]; donutTitle: string }) {
  return (
    <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginBottom: 28 }}>
      <ProgressDonut customers={customers} title={donutTitle} />
      <StationBars customers={customers} />
    </div>
  );
}

const TONES: Record<StatusTone, React.CSSProperties> = {
  ok: { background: '#E1F5E4', color: '#1E7B2C' },
  warn: { background: '#FFF3D6', color: '#9A6A00' },
  info: { background: '#E1ECFB', color: '#1D4C9A' },
  bad: { background: '#F8DEDE', color: '#A33B3B' },
  muted: { background: '#ECECEC', color: '#6B6B6B', textDecoration: 'line-through' },
};

export function StatusPill({ label, tone }: { label: string; tone: StatusTone }) {
  return <span style={{ ...TONES[tone], fontSize: 12, fontWeight: 700, padding: '4px 12px', borderRadius: 20, whiteSpace: 'nowrap' }}>{label}</span>;
}

export function Panel({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="glass-panel" style={{ padding: 22, marginBottom: 28 }}>
      <h2 style={{ marginBottom: hint ? 4 : 12 }}>{title}</h2>
      {hint && <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>{hint}</p>}
      {children}
    </div>
  );
}

/** Mini stage counters ("Chưa chọn quà: 3", …). */
export function StageTiles({ items }: { items: Array<{ value: number | string; label: string }> }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
      {items.map((i) => (
        <div key={i.label} style={{ background: 'rgba(20,126,147,0.06)', borderRadius: 12, padding: 12 }}>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{i.value}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{i.label}</div>
        </div>
      ))}
    </div>
  );
}

export type BirthdayColumn = 'day' | 'name' | 'company' | 'dept' | 'station' | 'type' | 'pic' | 'gift' | 'price' | 'supplier' | 'status' | 'photo';

const HEAD: Record<BirthdayColumn, string> = {
  day: 'Sinh nhật', name: 'Khách hàng', company: 'Công ty', dept: 'Dept', station: 'Station', type: 'Loại', pic: 'PIC',
  gift: 'Quà đề xuất', price: 'Giá', supplier: 'Nhà cung cấp', status: 'Tình trạng', photo: 'Ảnh thực tế',
};

function day(c: Customer): string {
  if (!c.birthDate) return '—';
  const [, m, d] = c.birthDate.split('-');
  return `${d}/${m}`;
}

export function BirthdayTable({ customers, columns, gifts, photoIds, onOpen }: {
  customers: Customer[];
  columns: BirthdayColumn[];
  gifts: GiftCatalogItem[];
  photoIds: Set<string>;
  onOpen: (c: Customer) => void;
}) {
  if (customers.length === 0) return <p style={{ color: 'var(--text-muted)', margin: 0 }}>Không có khách nào.</p>;
  const giftById = new Map(gifts.map((g) => [g.id, g]));
  const sorted = customers.slice().sort((a, b) => (a.birthDate ?? '').slice(5).localeCompare((b.birthDate ?? '').slice(5)));
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, minWidth: 640 }}>
        <thead>
          <tr style={{ textAlign: 'left', color: 'var(--text-muted)', fontSize: 12 }}>
            {columns.map((k) => <th key={k} style={{ padding: '8px 10px', borderBottom: '1px solid rgba(20,126,147,0.15)', whiteSpace: 'nowrap' }}>{HEAD[k]}</th>)}
            <th style={{ borderBottom: '1px solid rgba(20,126,147,0.15)' }} />
          </tr>
        </thead>
        <tbody>
          {sorted.map((c) => {
            const g = c.giftId ? giftById.get(c.giftId) : undefined;
            const isGift = c.greetingType === 'gift_visit';
            const st = giftStatus(c, photoIds.has(c.id));
            const cell: Record<BirthdayColumn, React.ReactNode> = {
              day: <strong>{day(c)}</strong>,
              name: <strong>{c.fullName}</strong>,
              company: c.company ?? '—',
              dept: <DepartmentBadge department={c.department} />,
              station: c.station,
              type: isGift ? '🎁 Gift' : '💌 eCard',
              pic: c.pic || '—',
              gift: !isGift ? '—' : g ? (
                <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span style={{ width: 30, flex: '0 0 30px' }}><GiftImage gift={g} rounded={6} zoomable={false} /></span>{g.name}</span>
              ) : <span style={{ color: 'var(--text-muted)' }}>Chưa chọn</span>,
              price: g ? formatVnd(g.price) : '—',
              supplier: g?.supplier || '—',
              status: <StatusPill label={st.label} tone={st.tone} />,
              photo: isGift ? (photoIds.has(c.id) ? '✓ Đã có' : '—') : '',
            };
            return (
              <tr key={c.id} style={{ borderBottom: '1px solid rgba(20,126,147,0.08)' }}>
                {columns.map((k) => <td key={k} style={{ padding: '10px', verticalAlign: 'middle' }}>{cell[k]}</td>)}
                <td style={{ padding: '10px' }}><button onClick={() => onOpen(c)} style={{ padding: '5px 12px', border: '1px solid #c5d6db', background: '#fff', borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit' }}>Mở</button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
