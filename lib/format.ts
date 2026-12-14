export type RowStatus = 'pending' | 'draft' | 'completed';

export type AdminOverview = {
  employees: import('./analytics').EmployeeRow[];
  summary: import('./summary').Summary;
  companyName: string;
  adminName: string;
  exportedAt: string;
};

export function statusLabel(status: RowStatus): string {
  if (status === 'completed') return 'مكتملة';
  if (status === 'draft') return 'ناقصة';
  return 'في الانتظار';
}

export function statusClasses(status: RowStatus): string {
  if (status === 'completed') return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  if (status === 'draft') return 'border-amber-200 bg-amber-50 text-amber-700';
  return 'border-slate-200 bg-slate-100 text-slate-600';
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('ar-MA', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}
