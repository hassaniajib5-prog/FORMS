import { ALL_FIELDS, normalizeEmployeeData } from './fields';
import type { Summary } from './summary';
import type { Employee } from './types';

export type EmployeeStatus = 'pending' | 'draft' | 'completed';

export interface EmployeeRow {
  id: string;
  name: string;
  token: string;
  url: string;
  createdAt: string;
  submittedAt: string | null;
  updatedAt: string | null;
  status: EmployeeStatus;
  completion: number;
  filled: number;
  totalFields: number;
  data: Record<string, string>;
}

export function toEmployeeRow(employee: Employee, url: string): EmployeeRow {
  const data = employee.data ? normalizeEmployeeData(employee.data) : null;
  const values = data
    ? ALL_FIELDS.reduce<Record<string, string>>((acc, field) => {
        acc[field.key] = data[field.key] ?? '';
        return acc;
      }, {})
    : {};

  const filled = ALL_FIELDS.filter((field) => (values[field.key] ?? '').trim() !== '').length;
  const isComplete = data ? filled === ALL_FIELDS.length : false;

  return {
    id: employee.id,
    name: employee.name,
    token: employee.token,
    url,
    createdAt: employee.createdAt,
    submittedAt: data?.submittedAt ?? null,
    updatedAt: data?.updatedAt ?? null,
    status: !data ? 'pending' : isComplete ? 'completed' : 'draft',
    completion: data ? Math.round((filled / ALL_FIELDS.length) * 100) : 0,
    filled,
    totalFields: ALL_FIELDS.length,
    data: values,
  };
}

export function summarize(statuses: EmployeeStatus[]): Summary {
  const total = statuses.length;
  const pending = statuses.filter((status) => status === 'pending').length;
  const completed = statuses.filter((status) => status === 'completed').length;
  const draft = statuses.filter((status) => status === 'draft').length;
  const submitted = total - pending;

  return {
    total,
    submitted,
    pending,
    completed,
    draft,
    completionPercent: total ? Math.round((submitted / total) * 100) : 0,
    allFieldsPercent: total ? Math.round((completed / total) * 100) : 0,
  };
}

export function summarizeRows(rows: EmployeeRow[]): Summary {
  return summarize(rows.map((row) => row.status));
}

export function statusLabel(status: EmployeeStatus): string {
  if (status === 'completed') return 'مكتملة';
  if (status === 'draft') return 'ناقصة';
  return 'في الانتظار';
}

export function statusStyles(status: EmployeeStatus): string {
  if (status === 'completed') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (status === 'draft') return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-slate-100 text-slate-600 border-slate-200';
}
