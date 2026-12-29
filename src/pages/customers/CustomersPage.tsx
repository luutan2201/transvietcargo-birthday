import { Fragment, useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Customer, Department, GiftCatalogItem, GreetingType, PaymentStaff, Station } from '../../types/entities';
import { customerService, currentRealYear } from '../../services/customer/customerService';
import { CustomerFormModal } from '../../components/customer/CustomerFormModal';
import { CustomerImportModal } from '../../components/customer/CustomerImportModal';
import { GiftPhotoModal } from '../../components/customer/GiftPhotoModal';
import { CustomerDetailPanel } from '../../components/customer/CustomerDetailPanel';
import { giftCatalogService } from '../../services/gift/giftCatalogService';
import { ExportYearModal } from '../../components/customer/ExportYearModal';
import { NextYearModal } from '../../components/customer/NextYearModal';
import { DepartmentBadge } from '../../components/common/DepartmentBadge';
import { normalizeExternalUrl } from '../../utils/url';
import { cancelNote, giftStatus, isFinished } from '../../utils/giftStatus';
import { StatusPill } from '../dashboard/DashboardParts';
import { GiftPickDialog } from '../../components/gift/GiftPickDialog';
import { giftPhotoRepository } from '../../data/repositories/GiftPhotoRepository';
import { giftWindowService } from '../../services/gift/giftWindowService';
import { paymentStaffService } from '../../services/payment/paymentStaffService';
import { DEFAULT_GIFT_WINDOW } from '../../data/repositories/GiftWindowRepository';
import { isWindowOpen, todayIso, formatDmy, windowDaysLeft, type GiftWindow } from '../../utils/giftRules';
import { useAuth } from '../../hooks/useAuth';
import { canMarkEcardSent, canPickGift, hasPermission } from '../../services/auth/permissions';

const MONTHS = [
  { value: 0, label: 'All months' },
  ...Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `Tháng ${i + 1}` })),
];

/** Sorts customers by birthday month/day ascending (Jan 1 → Dec 31); those
 * without a birthDate are pushed to the end so the list stays scannable. */
function sortByBirthday(customers: Customer[]): Customer[] {
  return [...customers].sort((a, b) => {
    if (!a.birthDate && !b.birthDate) return a.fullName.localeCompare(b.fullName);
    if (!a.birthDate) return 1;
    if (!b.birthDate) return -1;
    const [, aMonth, aDay] = a.birthDate.split('-');
    const [, bMonth, bDay] = b.birthDate.split('-');
    return `${aMonth}${aDay}`.localeCompare(`${bMonth}${bDay}`);
  });
}

function formatMoney(n?: number): string {
  if (n === undefined) return '—';
  return n.toLocaleString('vi-VN');
}

export default function CustomersPage() {
  const { session } = useAuth();
  // canEdit = MKT-level actions (new, import, delete, next-year list).
  // Per-customer editing happens in the detail panel (scoped by role/department).
  const canEdit = !!session && hasPermission(session.role, 'customers.edit');
  const [searchParams, setSearchParams] = useSearchParams();
  const focusedCustomerId = searchParams.get('customerId');

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [birthMonth, setBirthMonth] = useState(0);
  const [station, setStation] = useState<Station | ''>('');
  const [greetingType, setGreetingType] = useState<GreetingType | ''>('');
  const [department, setDepartment] = useState<Department | ''>('');
  const [pendingOnly, setPendingOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Customer | null | undefined>(undefined);
  const [showImport, setShowImport] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showNextYear, setShowNextYear] = useState(false);
  const [viewingGiftPhotos, setViewingGiftPhotos] = useState<Customer | null>(null);
  const [selectedYear, setSelectedYear] = useState<number>(currentRealYear());
  const [availableYears, setAvailableYears] = useState<number[]>([]);
  const [gifts, setGifts] = useState<GiftCatalogItem[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [giftWindow, setGiftWindow] = useState<GiftWindow>(DEFAULT_GIFT_WINDOW);
  const [payers, setPayers] = useState<PaymentStaff[]>([]);
  const [photoIds, setPhotoIds] = useState<Set<string>>(new Set());
  const [pickingId, setPickingId] = useState<string | null>(null);
  const today = todayIso();
  const windowOpen = isWindowOpen(giftWindow, today);
  // Staff land on their own customers (PIC = their code); Managers can narrow to their team.
  const [onlyMine, setOnlyMine] = useState(session?.role === 'staff');

  // Arriving from the Calendar/Dashboard (?customerId=…) opens that customer's details right away.
  useEffect(() => {
    if (focusedCustomerId) setOpenId(focusedCustomerId);
  }, [focusedCustomerId]);

  useEffect(() => {
    giftCatalogService.list().then(setGifts).catch(() => setGifts([]));
    giftWindowService.get().then(setGiftWindow);
    paymentStaffService.list().then(setPayers).catch(() => setPayers([]));
  }, []);

  useEffect(() => {
    customerService.listYears().then((years) => {
      setAvailableYears(years);
      // If the real current year has no data yet, fall back to the most
      // recent year that does, so the page doesn't just look empty by default.
      if (years.length > 0 && !years.includes(currentRealYear())) {
        setSelectedYear(years[0]);
      }
    });
  }, []);

  const reload = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);

    if (focusedCustomerId) {
      const c = await customerService.getById(focusedCustomerId);
      setCustomers(c ? [c] : []);
      if (!silent) setLoading(false);
      return;
    }

    let results: Customer[];
    const hasFilters = birthMonth || station || greetingType || pendingOnly;
    if (search) {
      results = await customerService.search(search, selectedYear);
    } else if (hasFilters) {
      results = await customerService.filter({
        birthMonth: birthMonth || undefined,
        station: station || undefined,
        greetingType: greetingType || undefined,
        pendingOnly: pendingOnly || undefined,
        year: selectedYear,
      });
    } else {
      results = (await customerService.list({ pageSize: 1000, year: selectedYear })).items;
    }
    if (department) results = results.filter((c) => (c.department ?? 'COM') === department);
    setCustomers(sortByBirthday(results));
    const giftIds = results.filter((c) => c.greetingType === 'gift_visit').map((c) => c.id);
    giftPhotoRepository.listByCustomerIds(giftIds)
      .then((ph) => setPhotoIds(new Set(ph.filter((x) => x.year === selectedYear).map((x) => x.customerId))))
      .catch(() => setPhotoIds(new Set()));
    if (!silent) setLoading(false);
  }, [search, birthMonth, station, department, greetingType, pendingOnly, focusedCustomerId, selectedYear]);

  useEffect(() => {
    const t = setTimeout(() => reload(), 250); // debounce
    return () => clearTimeout(t);
  }, [reload]);

  function clearFocus() {
    searchParams.delete('customerId');
    setSearchParams(searchParams);
  }

  const giftNameById = new Map(gifts.map((g) => [g.id, g.name]));
  const isCancelled = (c: Customer) => c.greetingType === 'gift_visit' && !!c.giftCancelled && !c.giftGiven;
  const refreshPhotos = useCallback(() => reload(true), [reload]);
  const giftLabel = (c: Customer) => (c.giftId && giftNameById.get(c.giftId)) || c.giftSuggestion || '';
  const myPic = (session?.pic ?? '').trim().toLowerCase();
  const visibleCustomers = !onlyMine || !session ? customers : customers.filter((c) => (
    session.role === 'staff'
      ? !!myPic && (c.pic ?? '').trim().toLowerCase() === myPic
      : session.role === 'manager' ? (c.department ?? 'COM') === session.department : true
  ));

  async function handleDelete(id: string) {
    if (!confirm('Move this customer to trash?')) return;
    await customerService.softDelete(id);
    reload(true);
  }

  // Toggling a checkbox updates local state immediately (no full reload,
  // no "Loading…" flicker) — this is what previously collapsed the table
  // height and reset the page's scroll position back to the top.
  async function handleToggleEcard(c: Customer) {
    const next = !c.ecardSent;
    setCustomers((prev) => prev.map((x) => (x.id === c.id ? { ...x, ecardSent: next } : x)));
    await customerService.toggleEcardSent(c.id, next);
  }

  const patchCustomer = (updated: Customer) => setCustomers((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));

  async function handlePick(c: Customer, gift: GiftCatalogItem) {
    patchCustomer(await customerService.update(c.id, { giftId: gift.id }));
  }

  // Customers of the same department that still need a gift picked (for the dialog's progress and "next").
  const pickingCustomer = pickingId ? customers.find((c) => c.id === pickingId) : undefined;
  const sameDept = pickingCustomer ? visibleCustomers.filter((c) => c.greetingType === 'gift_visit' && !c.giftCancelled && !c.giftGiven && (c.department ?? 'COM') === (pickingCustomer.department ?? 'COM')) : [];
  const nextToPick = pickingCustomer ? sameDept.find((c) => c.id !== pickingCustomer.id && !c.giftId) : undefined;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>Customers <span style={{ fontSize: 16, fontWeight: 500, color: 'var(--text-muted)' }}>— Danh sách năm {selectedYear}</span></h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => setShowExport(true)} style={secondaryButtonStyle} title="Xuất báo cáo rà soát cuối năm (chọn năm)">Export báo cáo</button>
          {canEdit && <button onClick={() => setShowNextYear(true)} style={secondaryButtonStyle} title={`Tạo danh sách năm ${selectedYear + 1} từ danh sách năm ${selectedYear}`}>＋ Tạo danh sách {selectedYear + 1}</button>}
          {canEdit && <button onClick={() => setShowImport(true)} style={secondaryButtonStyle}>Import Excel</button>}
          {canEdit && <button onClick={() => setEditing(null)} style={primaryButtonStyle}>+ New Customer</button>}
        </div>
      </div>

      <div className="glass-panel" style={{ padding: 10, marginTop: 12, fontSize: 14, background: windowOpen ? 'rgba(29,122,74,0.10)' : 'rgba(0,0,0,0.04)' }}>
        {windowOpen
          ? <>Đợt chọn quà đang mở đến hết <strong>{formatDmy(giftWindow.to)}</strong> (còn {windowDaysLeft(giftWindow, today)} ngày). Người chọn quà của từng phòng ban chọn cho khách phòng mình.</>
          : <>Đợt chọn quà: {formatDmy(giftWindow.from)} đến {formatDmy(giftWindow.to)}. {today < giftWindow.from ? 'Chưa mở.' : 'Đã đóng.'} MKT luôn chọn được.</>}
      </div>

      {selectedYear !== currentRealYear() && (
        <div className="glass-panel" style={{ padding: 12, marginTop: 12, background: 'rgba(255,193,7,0.10)', fontSize: 14 }}>
          ⚠ Bạn đang xem danh sách năm <strong>{selectedYear}</strong>, không phải năm hiện tại ({currentRealYear()}).
          Thêm/sửa/import ở đây sẽ áp dụng cho đúng năm {selectedYear}.
        </div>
      )}

      {focusedCustomerId ? (
        <div className="glass-panel" style={{ padding: 12, margin: '16px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 15 }}>Đang xem 1 khách hàng cụ thể (từ Calendar).</span>
          <button onClick={clearFocus} style={secondaryButtonStyle}>Xem tất cả khách hàng</button>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '16px 0' }}>
          <select value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))} style={{ ...selectStyle, fontWeight: 600 }}>
            {(availableYears.includes(currentRealYear()) ? availableYears : [currentRealYear(), ...availableYears]).map((y) => (
              <option key={y} value={y}>{y === currentRealYear() ? `${y} (hiện tại)` : y}</option>
            ))}
          </select>
          <input
            placeholder="Search by name, email, company, PIC…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 260, padding: 10, borderRadius: 10, border: '1px solid #d0d7e2' }}
          />
          <select value={birthMonth} onChange={(e) => setBirthMonth(Number(e.target.value))} style={selectStyle}>
            {MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
          <select value={station} onChange={(e) => setStation(e.target.value as Station | '')} style={selectStyle}>
            <option value="">All stations</option>
            <option value="SGN">SGN</option>
            <option value="DAD">DAD</option>
            <option value="HAN">HAN</option>
          </select>
          <select value={department} onChange={(e) => setDepartment(e.target.value as Department | '')} style={selectStyle}>
            <option value="">All departments</option>
            <option value="COM">COM</option>
            <option value="OPS">OPS</option>
          </select>
          <select value={greetingType} onChange={(e) => setGreetingType(e.target.value as GreetingType | '')} style={selectStyle}>
            <option value="">All greeting types</option>
            <option value="ecard_only">eCard only</option>
            <option value="gift_visit">Gift visit</option>
          </select>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 15 }}>
            <input type="checkbox" checked={pendingOnly} onChange={(e) => setPendingOnly(e.target.checked)} />
            Chưa hoàn thành
          </label>
          {(session?.role === 'staff' || session?.role === 'manager') && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 15 }}>
              <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />
              {session.role === 'staff' ? `Chỉ khách của tôi (PIC: ${session.pic || 'chưa có'})` : `Chỉ khách team ${session.department}`}
            </label>
          )}
        </div>
      )}

      <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '0 0 10px' }}>Bấm vào một dòng để mở thông tin chi tiết ngay bên dưới.</p>
      {onlyMine && session?.role === 'staff' && !session.pic && (
        <p style={{ fontSize: 14, color: '#a35a00' }}>Tài khoản của bạn chưa có mã PIC nên chưa có khách nào hiển thị. Nhờ MKT gán mã PIC ở mục Tài khoản, hoặc bỏ tick "Chỉ khách của tôi" để xem tất cả.</p>
      )}

      <div className="glass-panel" style={{ padding: 0, overflowX: 'auto' }}>
        <table style={{ width: '100%', minWidth: 1500, borderCollapse: 'collapse', fontSize: 15, tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: '8%' }} />
            <col style={{ width: '10%' }} />
            <col style={{ width: '3%' }} />
            <col style={{ width: '7%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '5%' }} />
            <col style={{ width: '5%' }} />
            <col style={{ width: '5%' }} />
            <col style={{ width: '7%' }} />
            <col style={{ width: '8%' }} />
            <col style={{ width: '5%' }} />
            <col style={{ width: '4%' }} />
            <col style={{ width: '7%' }} />
            <col style={{ width: '4%' }} />
            <col style={{ width: '4%' }} />
            <col style={{ width: '6%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '5%' }} />
          </colgroup>
          <thead>
            <tr style={{ background: 'rgba(0,59,122,0.06)', textAlign: 'left' }}>
              <th style={th}>Company</th>
              <th style={th}>Name</th>
              <th style={th}>Gender</th>
              <th style={th}>Position</th>
              <th style={th}>Email</th>
              <th style={th}>Birthday</th>
              <th style={th}>Station</th>
              <th style={th}>Dept</th>
              <th style={th}>Type</th>
              <th style={th}>Gift suggestion</th>
              <th style={th}>Budget</th>
              <th style={{ ...th, textAlign: 'center' }}>Link</th>
              <th style={th}>PIC</th>
              <th style={{ ...th, textAlign: 'center' }}>Ảnh</th>
              <th style={{ ...th, textAlign: 'center' }}>eCard</th>
              <th style={{ ...th, textAlign: 'center' }}>Chọn quà</th>
              <th style={th}>Trạng thái</th>
              {canEdit && <th style={th}></th>}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td style={td} colSpan={18}>Loading…</td></tr>
            ) : visibleCustomers.length === 0 ? (
              <tr><td style={td} colSpan={18}>No customers found.</td></tr>
            ) : (
              visibleCustomers.map((c) => (
                <Fragment key={c.id}>
                <tr
                  onClick={() => setOpenId(openId === c.id ? null : c.id)}
                  style={{ borderTop: '1px solid #eee', cursor: 'pointer', background: openId === c.id ? '#eaf4f6' : isFinished(c) ? '#eceff0' : undefined, ...(isFinished(c) ? { color: '#8a979c' } : null), ...(isCancelled(c) ? { textDecoration: 'line-through' } : null) }}
                  onMouseEnter={(e) => { if (openId !== c.id) e.currentTarget.style.background = 'rgba(20,126,147,0.04)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = openId === c.id ? '#eaf4f6' : isFinished(c) ? '#eceff0' : 'transparent'; }}
                >
                  <td style={ellipsisTd} title={c.company}>{c.company || '—'}</td>
                  <td style={ellipsisTd} title={c.fullName}>
                    {c.fullName}
                    {isCancelled(c) && <div style={{ textDecoration: 'none', display: 'inline-block', fontSize: 11, fontWeight: 700, background: '#6b6b6b', color: '#fff', borderRadius: 20, padding: '1px 8px', marginLeft: 6 }}>{cancelNote(c)}</div>}
                  </td>
                  <td style={td}>{genderLabel(c.gender)}</td>
                  <td style={ellipsisTd} title={c.position}>{c.position || '—'}</td>
                  <td style={ellipsisTd} title={c.email}>{c.email}</td>
                  <td style={td}>{c.birthDate ? formatBirthday(c.birthDate) : '—'}</td>
                  <td style={td}><StationBadge station={c.station} /></td>
                  <td style={td}><DepartmentBadge department={c.department} /></td>
                  <td style={td}>{c.greetingType === 'gift_visit' ? '🎁 Gift' : '💌 eCard'}</td>
                  <td style={ellipsisTd} title={giftLabel(c)}>
                    {c.greetingType === 'gift_visit' ? (giftLabel(c) || '—') : ''}
                  </td>
                  <td style={ellipsisTd}>{c.greetingType === 'gift_visit' ? formatMoney(c.giftBudget) : ''}</td>
                  <td style={{ ...td, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                    {c.greetingType === 'gift_visit' ? <GiftLinkCell url={c.giftLink} /> : null}
                  </td>
                  <td style={ellipsisTd} title={c.pic}>{c.pic || '—'}</td>
                  <td style={{ ...td, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                    {c.greetingType === 'gift_visit' ? (
                      <button onClick={() => setViewingGiftPhotos(c)} style={eyeButtonStyle} title="Xem/upload ảnh quà tặng">👁</button>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>—</span>
                    )}
                  </td>
                  <td style={{ ...td, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" checked={c.ecardSent} disabled={!canMarkEcardSent(session)} onChange={() => handleToggleEcard(c)} />
                  </td>
                  <td style={{ ...td, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                    {c.greetingType === 'gift_visit' && canPickGift(session, c, windowOpen) && (
                      <button onClick={() => setPickingId(c.id)} style={{ ...secondaryButtonStyle, padding: '4px 10px', background: c.giftId ? '#e3f4ea' : '#fff3de', fontWeight: 700 }}>{c.giftId ? 'Đổi quà' : 'Chọn quà'}</button>
                    )}
                  </td>
                  <td style={td}><span style={{ textDecoration: 'none', display: 'inline-block' }}><StatusPill {...giftStatus(c, photoIds.has(c.id))} /></span></td>
                  {canEdit && (
                    <td style={{ ...td, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => handleDelete(c.id)} style={{ ...linkBtn, color: 'var(--color-danger)' }}>Delete</button>
                    </td>
                  )}
                </tr>
                {openId === c.id && (
                  <tr>
                    <td colSpan={18} style={{ padding: 0 }}>
                      <CustomerDetailPanel
                        customer={c}
                        gifts={gifts}
                        giftWindow={giftWindow}
                        today={today}
                        payers={payers}
                        onPhotosChanged={refreshPhotos}
                        onUpdated={(updated) => setCustomers((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))}
                      />
                    </td>
                  </tr>
                )}
                </Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editing !== undefined && (
        <CustomerFormModal
          customer={editing}
          year={selectedYear}
          onClose={() => setEditing(undefined)}
          onSaved={() => { setEditing(undefined); reload(true); customerService.listYears().then(setAvailableYears); }}
        />
      )}
      {showImport && (
        <CustomerImportModal
          year={selectedYear}
          onClose={() => setShowImport(false)}
          onImported={() => { setShowImport(false); reload(); customerService.listYears().then(setAvailableYears); }}
        />
      )}
      {showExport && (
        <ExportYearModal years={availableYears} defaultYear={selectedYear} onClose={() => setShowExport(false)} />
      )}
      {showNextYear && (
        <NextYearModal
          fromYear={selectedYear}
          targetHasData={availableYears.includes(selectedYear + 1)}
          onClose={() => setShowNextYear(false)}
          onDone={(targetYear) => {
            setShowNextYear(false);
            customerService.listYears().then((years) => { setAvailableYears(years); setSelectedYear(targetYear); });
          }}
        />
      )}
      {pickingCustomer && (
        <GiftPickDialog
          customer={pickingCustomer}
          gifts={gifts}
          picked={sameDept.filter((c) => c.giftId).length}
          total={sameDept.length}
          next={nextToPick}
          onPick={(g) => handlePick(pickingCustomer, g)}
          onClose={() => setPickingId(null)}
          onNext={(n) => setPickingId(n.id)}
        />
      )}
      {viewingGiftPhotos && (
        <GiftPhotoModal customer={viewingGiftPhotos} onClose={() => setViewingGiftPhotos(null)} />
      )}
    </div>
  );
}

function formatBirthday(iso: string): string {
  const [, month, day] = iso.split('-');
  return `${day}/${month}`;
}

function genderLabel(gender: Customer['gender']): string {
  if (gender === 'male') return 'Nam';
  if (gender === 'female') return 'Nữ';
  return '—';
}

const STATION_COLORS: Record<Station, string> = { SGN: 'var(--color-secondary)', DAD: '#8E5FD9', HAN: 'var(--color-accent)' };

/** Shows just the word "Link"; clicking opens the saved URL in a new tab.
 * Re-validated here so a bad value in the database can never render as an
 * unsafe link. The cell stops click propagation so opening a link doesn't
 * also open the row's edit form. */
function GiftLinkCell({ url }: { url?: string }) {
  const href = normalizeExternalUrl(url);
  if (!href) return <span style={{ color: 'var(--text-muted)' }}>—</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={href}
      style={{ color: 'var(--color-secondary)', fontWeight: 600, textDecoration: 'underline' }}
    >
      Link
    </a>
  );
}

function StationBadge({ station }: { station: Station }) {
  return <span style={{ padding: '2px 8px', borderRadius: 8, fontSize: 13, color: '#fff', background: STATION_COLORS[station] }}>{station}</span>;
}

const th: React.CSSProperties = { padding: '10px 12px', fontWeight: 600, color: '#333', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const td: React.CSSProperties = { padding: '10px 12px' };
const ellipsisTd: React.CSSProperties = { padding: '10px 12px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const linkBtn: React.CSSProperties = { background: 'none', border: 'none', color: 'var(--color-secondary)', cursor: 'pointer', marginRight: 8, padding: 0, fontSize: 15 };
const eyeButtonStyle: React.CSSProperties = {
  width: 30, height: 30, borderRadius: '50%', border: 'none', cursor: 'pointer',
  background: 'rgba(20,126,147,0.10)', fontSize: 15, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
};
const primaryButtonStyle: React.CSSProperties = { padding: '10px 16px', background: 'var(--color-primary)', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer' };
const secondaryButtonStyle: React.CSSProperties = { padding: '10px 16px', background: '#eee', color: '#333', border: 'none', borderRadius: 10, cursor: 'pointer' };
const selectStyle: React.CSSProperties = { padding: 10, borderRadius: 10, border: '1px solid #d0d7e2' };
