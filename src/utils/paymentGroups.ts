import type { Department, PaymentStaff, Station } from '../types/entities';

/** Where each department works, and so which payment groups exist. */
export const PAYMENT_STATIONS: Record<Department, Station[]> = {
  COM: ['SGN', 'DAD', 'HAN'],
  OPS: ['SGN', 'HAN'],
};

export const PAYMENT_GROUPS: Array<{ department: Department; station: Station }> = (['COM', 'OPS'] as const)
  .flatMap((department) => PAYMENT_STATIONS[department].map((station) => ({ department, station })));

export const forGroup = (list: PaymentStaff[], department: Department, station: Station) =>
  list.filter((p) => p.department === department && p.station === station);
