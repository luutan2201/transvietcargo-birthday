import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { customerService } from '../../services/customer/customerService';
import { giftCatalogService } from '../../services/gift/giftCatalogService';
import { giftPhotoRepository } from '../../data/repositories/GiftPhotoRepository';
import { editRequestService } from '../../services/request/editRequestService';
import { useAuth } from '../../hooks/useAuth';
import { getTimeBasedGreeting } from '../../utils/greeting';
import { getTodaysActionList, isPendingToday } from '../../utils/todaysBirthdays';
import { summarizeGifts } from '../../utils/giftStatus';
import type { Customer, GiftCatalogItem } from '../../types/entities';
import { BirthdayTable, ChartsRow, Panel, StageTiles, StatCard, StatGrid, type BirthdayColumn } from './DashboardParts';

const QUICK_ACTIONS = [
  { icon: '👤', title: 'Khách hàng mới', desc: 'Thêm khách hàng vào hệ thống', to: '/customers' },
  { icon: '◈', title: 'Tạo eCard', desc: 'Tạo thiệp cho khách hàng', to: '/cards' },
  { icon: '✉', title: 'Tạo Email', desc: 'Soạn email chúc mừng sinh nhật', to: '/email' },
];

export default function DashboardPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ customers: 0, pendingGifts: 0 });
  const [birthdaysThisMonth, setBirthdaysThisMonth] = useState<Customer[]>([]);
  const [todaysList, setTodaysList] = useState<Customer[]>([]);
  const [gifts, setGifts] = useState<GiftCatalogItem[]>([]);
  const [photoIds, setPhotoIds] = useState<Set<string>>(new Set());
  const [pendingRequests, setPendingRequests] = useState(0);

  useEffect(() => {
    (async () => {
      const { total: customers } = await customerService.list({ pageSize: 1 });
      const currentMonth = new Date().getMonth() + 1;
      const monthList = await customerService.listByBirthMonth(currentMonth);
      const pendingGifts = await customerService.filter({ greetingType: 'gift_visit', pendingOnly: true });
      setStats({ customers, pendingGifts: pendingGifts.length });
      setBirthdaysThisMonth(monthList);
      setTodaysList(getTodaysActionList(monthList));

      // The pieces below come from tables added later; a failure must not blank the whole dashboard.
      giftCatalogService.list().then(setGifts).catch(() => setGifts([]));
      giftPhotoRepository.listByCustomerIds(monthList.filter((c) => c.greetingType === 'gift_visit').map((c) => c.id))
        .then((photos) => setPhotoIds(new Set(photos.map((p) => p.customerId))))
        .catch(() => setPhotoIds(new Set()));
      editRequestService.list()
        .then((all) => setPendingRequests(all.filter((r) => r.status === 'pending' && (
          session?.role === 'mkt' || (session?.role === 'manager' && r.department === session.department) || (session?.role === 'staff' && r.requestedBy === session.id)
        )).length))
        .catch(() => setPendingRequests(0));
    })();
  }, [session?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const todaysPending = todaysList.filter(isPendingToday);
  const isFriday = new Date().getDay() === 5;
  const role = session?.role;
  const openCustomer = (c: Customer) => navigate(`/customers?customerId=${c.id}`);
  const giftsThisMonth = summarizeGifts(birthdaysThisMonth, photoIds);
  const monthLabel = `Tháng ${new Date().getMonth() + 1}`;

  const header = (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28, flexWrap: 'wrap', gap: 16 }}>
      <div>
        <h1>{getTimeBasedGreeting()}, {session?.displayName?.split(' ').slice(-1)[0] ?? ''} 👋</h1>
        <p style={{ marginTop: 4 }}>{new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}</p>
      </div>
    </div>
  );

  // ---- Admin (HR): gifts to order, grouped by supplier -------------------
  if (role === 'hr') {
    const giftCustomers = birthdaysThisMonth.filter((c) => c.greetingType === 'gift_visit');
    const toBuy = giftCustomers.filter((c) => c.giftId && !c.giftGiven);
    const giftById = new Map(gifts.map((g) => [g.id, g]));
    const bySupplier = new Map<string, { count: number; total: number }>();
    for (const c of toBuy) {
      const g = giftById.get(c.giftId!);
      if (!g) continue;
      const cur = bySupplier.get(g.supplier || 'Chưa có NCC') ?? { count: 0, total: 0 };
      bySupplier.set(g.supplier || 'Chưa có NCC', { count: cur.count + 1, total: cur.total + g.price });
    }
    const columns: BirthdayColumn[] = ['day', 'name', 'station', 'gift', 'price', 'supplier', 'status', 'photo'];
    return (
      <div>
        {header}
        <StatGrid>
          <StatCard icon="🎁" iconBg="#FDEDEA" iconColor="#D8462F" label={`Quà cần chuẩn bị (${monthLabel})`} value={giftsThisMonth.total} hint="khách tặng quà" />
          <StatCard icon="⏳" iconBg="#FFF3E0" iconColor="#E08A00" label="Chờ chọn quà" value={giftsThisMonth.noGift} hint="MKT hoặc Manager sẽ chọn" />
          <StatCard icon="🛒" iconBg="#E3F3F6" iconColor="#147E93" label="Cần liên hệ NCC mua" value={giftsThisMonth.chosenWaiting + giftsThisMonth.bought} hint="đã chọn quà, chưa tặng" />
          <StatCard icon="📷" iconBg="#E1F5E4" iconColor="#1E7B2C" label="Đã có ảnh thực tế" value={`${giftsThisMonth.withPhoto}/${giftsThisMonth.total}`} hint="tải ảnh sau khi mua" />
        </StatGrid>
        <Panel title="Tổng hợp theo nhà cung cấp" hint="Các phần quà đã chọn nhưng chưa tặng.">
          {bySupplier.size === 0 ? <p style={{ margin: 0, color: 'var(--text-muted)' }}>Chưa có quà nào được chọn.</p> : (
            <StageTiles items={Array.from(bySupplier.entries()).map(([name, v]) => ({ value: `${v.count} phần`, label: `${name} · ${v.total.toLocaleString('vi-VN')} đ` }))} />
          )}
        </Panel>
        <Panel title="Danh sách quà cần đặt" hint="Bấm Mở để vào khách và tải ảnh thực tế của quà.">
          <BirthdayTable customers={giftCustomers} columns={columns} gifts={gifts} photoIds={photoIds} onOpen={openCustomer} />
        </Panel>
      </div>
    );
  }

  // ---- Staff: only the customers they are PIC of -------------------------
  if (role === 'staff') {
    const pic = (session?.pic ?? '').trim().toLowerCase();
    const mine = pic ? birthdaysThisMonth.filter((c) => (c.pic ?? '').trim().toLowerCase() === pic) : [];
    const mineGifts = mine.filter((c) => c.greetingType === 'gift_visit');
    return (
      <div>
        {header}
        {!pic && (
          <div className="glass-panel" style={{ padding: 16, marginBottom: 20, background: 'rgba(255,193,7,0.10)', fontSize: 14 }}>
            Tài khoản của bạn chưa có mã PIC nên chưa thể lọc khách của bạn. Nhờ MKT gán mã PIC ở mục Tài khoản.
          </div>
        )}
        <StatGrid>
          <StatCard icon="◉" iconBg="#E3F3F6" iconColor="#147E93" label="Sinh nhật tháng này" value={mine.length} hint={`khách tôi phụ trách${pic ? ` (PIC: ${session?.pic})` : ''}`} />
          <StatCard icon="🎁" iconBg="#FDEDEA" iconColor="#D8462F" label="Khách tặng quà" value={mineGifts.length} hint={`${mineGifts.filter((c) => !c.giftId).length} chưa chọn quà`} />
          <StatCard icon="📝" iconBg="#FFF3E0" iconColor="#E08A00" label="Yêu cầu của tôi chờ duyệt" value={pendingRequests} hint={`Manager ${session?.department ?? ''} sẽ duyệt`} />
        </StatGrid>
        <ChartsRow customers={mine} donutTitle="Tiến độ khách của tôi" />
        <Panel title={`Khách của tôi sinh nhật ${monthLabel.toLowerCase()} (${mine.length})`} hint="Bấm Mở để xem chi tiết, chọn quà đề xuất hoặc đề xuất chỉnh sửa.">
          <BirthdayTable customers={mine} columns={['day', 'name', 'company', 'station', 'type', 'gift', 'status']} gifts={gifts} photoIds={photoIds} onOpen={openCustomer} />
        </Panel>
      </div>
    );
  }

  // ---- Manager: everyone's birthdays this month, edits only their team ---
  if (role === 'manager') {
    const team = birthdaysThisMonth.filter((c) => (c.department ?? 'COM') === session?.department);
    const teamGifts = summarizeGifts(team, photoIds);
    return (
      <div>
        {header}
        <StatGrid>
          <StatCard icon="◉" iconBg="#E3F3F6" iconColor="#147E93" label={`Sinh nhật ${monthLabel.toLowerCase()} (tất cả)`} value={birthdaysThisMonth.length} hint="COM + OPS" />
          <StatCard icon="🎂" iconBg="#FFF3E0" iconColor="#E08A00" label={`Khách team ${session?.department}`} value={team.length} hint="bạn được chỉnh sửa" />
          <StatCard icon="🎁" iconBg="#FDEDEA" iconColor="#D8462F" label="Team chưa chọn quà" value={teamGifts.noGift} hint={`trên ${teamGifts.total} khách tặng quà`} />
          <StatCard icon="📝" iconBg="#FFF3E0" iconColor="#E08A00" label="Yêu cầu chờ bạn duyệt" value={pendingRequests} hint={`của team ${session?.department}`} />
        </StatGrid>
        <ChartsRow customers={birthdaysThisMonth} donutTitle="Tiến độ sinh nhật tháng này (tất cả)" />
        <Panel title={`Khách sinh nhật ${monthLabel.toLowerCase()} (${birthdaysThisMonth.length})`} hint={`Bạn xem được tất cả khách, chỉ chỉnh sửa được khách ${session?.department}. Việc gửi eCard do MKT phụ trách.`}>
          <BirthdayTable customers={birthdaysThisMonth} columns={['day', 'name', 'company', 'dept', 'station', 'type', 'gift', 'status']} gifts={gifts} photoIds={photoIds} onOpen={openCustomer} />
        </Panel>
      </div>
    );
  }

  // ---- MKT: everything ----------------------------------------------------
  return (
    <div>
      {header}

      {todaysList.length > 0 && (
        <div className="glass-panel" style={{ padding: 24, marginBottom: 28, border: todaysPending.length > 0 ? '2px solid var(--color-warning)' : undefined }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <h2>🎂 Cần xử lý hôm nay ({todaysPending.length}/{todaysList.length})</h2>
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14 }}>
            {isFriday
              ? 'Hôm nay Thứ 6 — danh sách bao gồm cả sinh nhật rơi vào Thứ 7 và Chủ Nhật, chuẩn bị trước theo quy trình.'
              : 'Danh sách khách hàng có sinh nhật hôm nay, đã tự động tổng hợp — bấm để tạo eCard/email sẵn sàng gửi.'}
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {todaysList.map((c) => {
              const pending = isPendingToday(c);
              return (
                <div
                  key={c.id}
                  style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '12px 16px', borderRadius: 12,
                    background: pending ? 'rgba(255,193,7,0.10)' : 'rgba(76,175,80,0.08)',
                  }}
                >
                  <span style={{ fontSize: 14 }}>
                    <strong>{c.fullName}</strong> <span style={{ color: 'var(--text-muted)' }}>({c.company ?? '—'} · {c.station} · {c.greetingType === 'gift_visit' ? '🎁 Gift visit' : '💌 eCard only'})</span>
                  </span>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {pending ? (
                      <>
                        <button
                          onClick={() => navigate(`/cards?customerId=${c.id}`)}
                          style={{ padding: '6px 12px', border: 'none', borderRadius: 8, background: '#fff', color: 'var(--color-primary)', cursor: 'pointer', fontSize: 13, boxShadow: '0 0 0 1px rgba(20,126,147,0.2)' }}
                        >
                          Tạo eCard
                        </button>
                        <button
                          onClick={() => navigate(`/email?customerId=${c.id}`)}
                          style={{ padding: '6px 12px', border: 'none', borderRadius: 8, background: 'var(--color-primary)', color: '#fff', cursor: 'pointer', fontSize: 13 }}
                        >
                          Soạn & Gửi Email
                        </button>
                      </>
                    ) : (
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#1E7B2C' }}>✓ Đã xong</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="glass-panel" style={{ padding: 24, marginBottom: 28 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2>Thao tác nhanh</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
          {QUICK_ACTIONS.map((qa) => (
            <div
              key={qa.title}
              onClick={() => navigate(qa.to)}
              style={{
                background: 'rgba(255,255,255,0.6)', borderRadius: 18, padding: 18,
                borderTop: '3px solid var(--color-primary)', boxShadow: '0 6px 18px rgba(20,126,147,0.06)',
                cursor: 'pointer',
              }}
            >
              <div style={{ width: 42, height: 42, borderRadius: 12, background: 'var(--color-primary-light)', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 19, marginBottom: 12 }}>
                {qa.icon}
              </div>
              <h3>{qa.title}</h3>
              <p style={{ fontSize: 13 }}>{qa.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <StatGrid>
        <StatCard icon="◉" iconBg="#E3F3F6" iconColor="#147E93" label="Tổng khách hàng" value={stats.customers} />
        <StatCard icon="🎂" iconBg="#FFF3E0" iconColor="#E08A00" label="Sinh nhật tháng này" value={birthdaysThisMonth.length} />
        <StatCard icon="🎁" iconBg="#FDEDEA" iconColor="#D8462F" label="Gift visit chờ xử lý" value={stats.pendingGifts} />
        <StatCard icon="📝" iconBg="#FFF3E0" iconColor="#E08A00" label="Yêu cầu chờ duyệt" value={pendingRequests} hint="từ Staff, Manager sẽ duyệt" />
      </StatGrid>

      <ChartsRow customers={birthdaysThisMonth} donutTitle="Tiến độ sinh nhật tháng này" />

      <Panel title="Giám sát quà tặng tháng này" hint="Theo dõi từng bước từ chọn quà, mua quà đến tặng quà.">
        <StageTiles items={[
          { value: giftsThisMonth.noGift, label: 'Chưa chọn quà' },
          { value: giftsThisMonth.chosenWaiting, label: 'Đã chọn, chờ mua' },
          { value: `${giftsThisMonth.withPhoto}/${giftsThisMonth.total}`, label: 'Đã có ảnh thực tế' },
          { value: giftsThisMonth.given, label: 'Đã tặng' },
        ]} />
      </Panel>

      <Panel title={`Sinh nhật tháng này (${birthdaysThisMonth.length})`}>
        <BirthdayTable customers={birthdaysThisMonth} columns={['day', 'name', 'company', 'dept', 'station', 'type', 'gift', 'status']} gifts={gifts} photoIds={photoIds} onOpen={openCustomer} />
      </Panel>
    </div>
  );
}

