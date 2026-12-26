import type { Department } from '../../types/entities';

export const DEPARTMENT_COLORS: Record<Department, { bg: string; fg: string; accent: string }> = {
  COM: { bg: '#E6F1FB', fg: '#0C447C', accent: '#378ADD' },
  OPS: { bg: '#E1F5EE', fg: '#085041', accent: '#1D9E75' },
};

/** Nhãn phòng ban (COM / OPS) — cùng 1 màu ở trang Customers và Calendar. */
export function DepartmentBadge({ department, small }: { department?: Department; small?: boolean }) {
  const d: Department = department ?? 'COM';
  const c = DEPARTMENT_COLORS[d];
  return (
    <span
      style={{
        display: 'inline-block', padding: small ? '0 6px' : '2px 8px', borderRadius: 8, fontWeight: 700,
        fontSize: small ? 11 : 13, background: c.bg, color: c.fg, lineHeight: small ? '16px' : 'normal',
      }}
    >
      {d}
    </span>
  );
}
