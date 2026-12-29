import { useEffect, useState } from 'react';
import type { Department, Profile, UserRole } from '../../types/entities';
import { authService, DEFAULT_PASSWORD } from '../../services/auth/authService';
import { useAuth } from '../../hooks/useAuth';

/** The role dropdown mixes role + department so MKT picks exactly the
 * names used in the team: MKT, Admin, Staff, Manager COM, Manager OPS. */
type RoleOption = 'mkt' | 'hr' | 'staff' | 'mgr_COM' | 'mgr_OPS';

const ROLE_OPTIONS: Array<{ value: RoleOption; label: string; help: string }> = [
  { value: 'mkt', label: 'MKT', help: 'Toàn quyền: sửa mọi thứ, gửi eCard/Email, quản lý kho quà, tạo tài khoản, duyệt mọi yêu cầu.' },
  { value: 'hr', label: 'Admin', help: 'Hành chính nhân sự (đặt quà): chỉ xem khách, tải ảnh thực tế của quà và chỉnh sửa trong tab Quản lý quà tặng. Không sửa được thông tin khách.' },
  { value: 'staff', label: 'Staff', help: 'Nhân viên Sales hoặc OPS: chỉ xem. Muốn chỉnh sửa phải đề xuất để Manager của team duyệt.' },
  { value: 'mgr_COM', label: 'Manager COM', help: 'Quản lý toàn bộ danh sách COM: sửa thông tin khách COM, chọn quà, xử lý yêu cầu chỉnh sửa của team COM.' },
  { value: 'mgr_OPS', label: 'Manager OPS', help: 'Giống Manager COM nhưng cho team OPS.' },
];

function toOption(p: Pick<Profile, 'role' | 'department'>): RoleOption {
  if (p.role === 'manager') return p.department === 'OPS' ? 'mgr_OPS' : 'mgr_COM';
  return p.role;
}

function fromOption(o: RoleOption): { role: UserRole; department?: Department } {
  if (o === 'mgr_COM') return { role: 'manager', department: 'COM' };
  if (o === 'mgr_OPS') return { role: 'manager', department: 'OPS' };
  return { role: o };
}

export default function AdminPage() {
  const { session } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [option, setOption] = useState<RoleOption>('staff');
  const [department, setDepartment] = useState<Department>('COM');
  const [pic, setPic] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function reload() {
    setProfiles(await authService.listProfiles());
  }
  useEffect(() => { reload(); }, []);

  async function handleCreateUser() {
    setError(null);
    setNotice(null);
    if (!displayName.trim() || !email.trim()) { setError('Cần nhập tên hiển thị và email.'); return; }
    setCreating(true);
    try {
      const { role, department: roleDept } = fromOption(option);
      await authService.createUser({
        email: email.trim(),
        displayName: displayName.trim(),
        role,
        department: role === 'staff' ? department : roleDept,
        pic,
      });
      setNotice(`Đã tạo tài khoản ${email.trim()}. Mật khẩu mặc định: ${DEFAULT_PASSWORD}`);
      setEmail(''); setDisplayName(''); setPic('');
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user');
    } finally {
      setCreating(false);
    }
  }

  async function handleAccessChange(p: Profile, next: { role: UserRole; department?: Department; pic?: string }) {
    setActionError(null);
    try {
      await authService.updateAccess(p.id, next);
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không cập nhật được');
    }
  }

  async function handleResetPassword(p: Profile) {
    if (!confirm(`Reset mật khẩu của "${p.displayName}" về ${DEFAULT_PASSWORD}?`)) return;
    setActionError(null);
    setNotice(null);
    try {
      await authService.resetPasswordToDefault(p.id);
      setNotice(`Đã reset mật khẩu của ${p.displayName} về ${DEFAULT_PASSWORD}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to reset password');
    }
  }

  async function handleDeleteUser(id: string, label: string) {
    if (!confirm(`Xoá vĩnh viễn tài khoản "${label}"? Không thể hoàn tác.`)) return;
    setActionError(null);
    try {
      await authService.deleteUser(id);
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete user');
    }
  }

  const help = ROLE_OPTIONS.find((o) => o.value === option)?.help;

  return (
    <div>
      <h1>Tài khoản</h1>

      <div className="glass-panel" style={{ padding: 22, marginBottom: 18 }}>
        <h3 style={{ marginBottom: 12 }}>Tạo tài khoản mới</h3>
        <p style={{ fontSize: 13, marginBottom: 12 }}>
          Tài khoản mới có mật khẩu mặc định <strong>{DEFAULT_PASSWORD}</strong>. Người dùng đăng nhập bằng email này, không cần tự đăng ký.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input placeholder="Họ tên" value={displayName} onChange={(e) => setDisplayName(e.target.value)} style={inputStyle} />
          <input placeholder="Email đăng nhập" type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} />
          <select value={option} onChange={(e) => setOption(e.target.value as RoleOption)} style={inputStyle} aria-label="Role">
            {ROLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {option === 'staff' && (
            <>
              <select value={department} onChange={(e) => setDepartment(e.target.value as Department)} style={{ ...inputStyle, minWidth: 110 }} aria-label="Department">
                <option value="COM">COM</option>
                <option value="OPS">OPS</option>
              </select>
              <input placeholder="Mã PIC (VD: HTH)" value={pic} onChange={(e) => setPic(e.target.value)} style={{ ...inputStyle, minWidth: 140 }} />
            </>
          )}
          <button onClick={handleCreateUser} disabled={creating} style={primaryBtn}>
            {creating ? 'Đang tạo…' : 'Tạo tài khoản'}
          </button>
        </div>
        {help && <p style={{ fontSize: 13, margin: '10px 0 0', color: 'var(--text-secondary)' }}>{help}</p>}
        {error && <p style={{ color: 'var(--color-danger)', fontSize: 14 }}>{error}</p>}
      </div>

      {notice && <p style={{ color: '#1d6b3f', fontSize: 14, marginBottom: 8 }}>{notice}</p>}
      {actionError && <p style={{ color: 'var(--color-danger)', fontSize: 14, marginBottom: 8 }}>{actionError}</p>}

      <div className="glass-panel" style={{ padding: 0, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 15, minWidth: 760 }}>
          <thead>
            <tr style={{ background: 'rgba(20,126,147,0.06)', textAlign: 'left' }}>
              <th style={th}>Tên</th><th style={th}>Email</th><th style={th}>Role</th><th style={th}>Department / PIC</th><th style={th}></th>
            </tr>
          </thead>
          <tbody>
            {profiles.map((p) => (
              <tr key={p.id} style={{ borderTop: '1px solid #eee' }}>
                <td style={td}>{p.displayName}</td>
                <td style={td}>{p.email}</td>
                <td style={td}>
                  <select
                    value={toOption(p)}
                    onChange={(e) => {
                      const next = fromOption(e.target.value as RoleOption);
                      const needsDept = next.role === 'staff';
                      handleAccessChange(p, { ...next, department: needsDept ? p.department ?? 'COM' : next.department, pic: p.pic });
                    }}
                    disabled={p.id === session?.id}
                    title={p.id === session?.id ? 'Không tự đổi role của chính mình' : undefined}
                    style={{ padding: 6 }}
                  >
                    {ROLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </td>
                <td style={td}>
                  {p.role === 'staff' ? (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <select
                        value={p.department ?? 'COM'}
                        onChange={(e) => handleAccessChange(p, { role: 'staff', department: e.target.value as Department, pic: p.pic })}
                        style={{ padding: 6 }}
                        aria-label="Department"
                      >
                        <option value="COM">COM</option>
                        <option value="OPS">OPS</option>
                      </select>
                      <input
                        key={p.id + (p.pic ?? '')}
                        defaultValue={p.pic ?? ''}
                        placeholder="Mã PIC"
                        onBlur={(e) => { if (e.target.value.trim() !== (p.pic ?? '')) handleAccessChange(p, { role: 'staff', department: p.department, pic: e.target.value }); }}
                        style={{ padding: 6, width: 110 }}
                      />
                    </div>
                  ) : p.role === 'manager' ? p.department : '—'}
                </td>
                <td style={td}>
                  <button onClick={() => handleResetPassword(p)} style={linkBtn}>Reset mật khẩu</button>
                  {p.id !== session?.id && (
                    <button onClick={() => handleDeleteUser(p.id, p.displayName)} style={{ ...linkBtn, color: 'var(--color-danger)' }}>
                      Xoá
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="glass-panel" style={{ padding: 0, marginTop: 18, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, minWidth: 640 }}>
          <thead>
            <tr style={{ background: 'rgba(20,126,147,0.06)', textAlign: 'left' }}>
              <th style={th}>Quyền</th><th style={th}>MKT</th><th style={th}>Admin</th><th style={th}>Manager</th><th style={th}>Staff</th>
            </tr>
          </thead>
          <tbody>
            {MATRIX.map((row) => (
              <tr key={row[0]} style={{ borderTop: '1px solid #eee' }}>
                {row.map((cell, i) => <td key={i} style={{ ...td, fontWeight: i === 0 ? 600 : 400 }}>{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const MATRIX: string[][] = [
  ['Xem toàn bộ khách', '✓', '✓', '✓', '✓'],
  ['Sửa thông tin khách', '✓ tất cả', '—', '✓ team mình', 'Đề xuất, chờ duyệt'],
  ['Chọn quà từ kho', '✓', '—', '✓ team mình', 'Đề xuất, chờ duyệt'],
  ['Tải ảnh thực tế của quà', '✓', '✓', '✓ team mình', '—'],
  ['Sửa kho quà', '✓', '✓', '—', '—'],
  ['Gửi eCard / Email', '✓', '—', '—', '—'],
  ['Duyệt yêu cầu chỉnh sửa', '✓ tất cả', '—', '✓ team mình', '—'],
  ['Tạo tài khoản', '✓', '—', '—', '—'],
];

const th: React.CSSProperties = { padding: '10px 14px', fontWeight: 600 };
const td: React.CSSProperties = { padding: '10px 14px', verticalAlign: 'top' };
const inputStyle: React.CSSProperties = { minWidth: 160 };
const primaryBtn: React.CSSProperties = { padding: '10px 16px', border: 'none', borderRadius: 10, background: 'var(--color-primary)', color: '#fff', cursor: 'pointer' };
const linkBtn: React.CSSProperties = { background: 'none', border: 'none', color: 'var(--color-primary)', cursor: 'pointer', fontSize: 13, marginRight: 12, padding: 0 };
