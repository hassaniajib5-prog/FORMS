import { ALL_FIELDS, MARITAL_STATUSES, REQUIRED_FIELDS, emptyEmployeeData } from './fields';
import type { EmployeeData } from './types';

export interface ValidationResult {
  data: EmployeeData;
  errors: Partial<Record<string, string>>;
  valid: boolean;
}

const MAX_LENGTH = 250;

function clean(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value).replace(/\s+/g, ' ').trim().slice(0, MAX_LENGTH);
}

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  return !Number.isNaN(date.getTime());
}

/**
 * ينظّف بيانات الموظف ويقبل فقط الحقول المعروفة.
 * الحقول الإلزامية: الاسم الكامل ورقم التأجير.
 */
export function validateEmployeeData(input: unknown): ValidationResult {
  const source = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const data = emptyEmployeeData();
  const errors: Partial<Record<string, string>> = {};

  for (const field of ALL_FIELDS) {
    const value = clean(source[field.key]);
    data[field.key] = value;

    if (field.required && !value) {
      errors[field.key] = `حقل «${field.label}» مطلوب`;
    }
    if (field.type === 'date' && value && !isDate(value)) {
      errors[field.key] = `تاريخ «${field.label}» غير صالح`;
    }
    if (field.key === 'maritalStatus' && value && !MARITAL_STATUSES.includes(value)) {
      errors[field.key] = 'الحالة العائلية غير صالحة';
    }
  }

  for (const key of REQUIRED_FIELDS) {
    if (!data[key] && !errors[key]) errors[key] = 'هذا الحقل مطلوب';
  }

  return { data, errors, valid: Object.keys(errors).length === 0 };
}
