import type { EmployeeData } from './types';

export type FieldKey = keyof Omit<EmployeeData, 'submittedAt' | 'updatedAt'>;

export type FieldType = 'text' | 'date' | 'select' | 'tel';

export interface FieldDefinition {
  key: FieldKey;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  options?: string[];
  hint?: string;
  wide?: boolean;
}

export interface FieldGroup {
  id: string;
  title: string;
  description: string;
  fields: FieldDefinition[];
}

export const MARITAL_STATUSES = ['أعزب/عزباء', 'متزوج/متزوجة', 'مطلق/مطلقة', 'أرمل/أرملة'];

export const FIELD_GROUPS: FieldGroup[] = [
  {
    id: 'basic',
    title: 'المعلومات الأساسية',
    description: 'الهوية والحالة العائلية',
    fields: [
      {
        key: 'fullName',
        label: 'الاسم الكامل',
        type: 'text',
        required: true,
        placeholder: 'الاسم الشخصي والعائلي',
        wide: true,
      },
      {
        key: 'hiringNumber',
        label: 'رقم التأجير',
        type: 'text',
        required: true,
        placeholder: 'مثال: 123456',
      },
      {
        key: 'nationalId',
        label: 'رقم البطاقة الوطنية',
        type: 'text',
        placeholder: 'رقم البطاقة الوطنية',
      },
      {
        key: 'dateOfBirth',
        label: 'تاريخ الازدياد',
        type: 'date',
      },
      {
        key: 'maritalStatus',
        label: 'الحالة العائلية',
        type: 'select',
        options: MARITAL_STATUSES,
      },
    ],
  },
  {
    id: 'career',
    title: 'المعلومات المهنية',
    description: 'الدرجة والرتبة الإدارية',
    fields: [
      {
        key: 'grade',
        label: 'الدرجة',
        type: 'text',
        placeholder: 'مثال: الدرجة الأولى',
      },
      {
        key: 'gradeDate',
        label: 'تاريخ الدرجة',
        type: 'date',
      },
      {
        key: 'rank',
        label: 'الرتبة',
        type: 'text',
        placeholder: 'مثال: مفتش ممتاز',
      },
      {
        key: 'rankDate',
        label: 'تاريخ الرتبة',
        type: 'date',
      },
    ],
  },
  {
    id: 'inspection',
    title: 'معلومات التفتيش',
    description: 'آخر نقطة تفتيش ومعلوماتها',
    fields: [
      {
        key: 'lastCheckpoint',
        label: 'آخر نقطة تفتيش',
        type: 'text',
        placeholder: 'اسم أو رقم آخر نقطة تفتيش',
        wide: true,
      },
      {
        key: 'inspectorName',
        label: 'اسم المفتش',
        type: 'text',
        placeholder: 'الاسم الكامل للمفتش',
      },
      {
        key: 'inspectionDate',
        label: 'تاريخ التفتيش',
        type: 'date',
      },
    ],
  },
  {
    id: 'certificates',
    title: 'الشهادات والتخصص',
    description: 'آخر شهادة محصل عليها',
    fields: [
      {
        key: 'lastCertificate',
        label: 'آخر شهادة محصل عليها',
        type: 'text',
        placeholder: 'مثال: شهادة الدراسات العليا',
        wide: true,
      },
      {
        key: 'specialization',
        label: 'التخصص',
        type: 'text',
        placeholder: 'مثال: تدبير الموارد البشرية',
      },
      {
        key: 'issuingInstitution',
        label: 'المؤسسة المسلمة للشهادة',
        type: 'text',
        placeholder: 'اسم المؤسسة',
        wide: true,
      },
      {
        key: 'certificateDate',
        label: 'تاريخ الشهادة',
        type: 'date',
      },
      {
        key: 'certificateCity',
        label: 'المدينة',
        type: 'text',
        placeholder: 'مدينة الحصول على الشهادة',
        hint: 'المدينة التي حصلت فيها على الشهادة',
      },
    ],
  },
];

export const ALL_FIELDS: FieldDefinition[] = FIELD_GROUPS.flatMap((group) => group.fields);

export const FIELD_LABELS: Record<FieldKey, string> = ALL_FIELDS.reduce(
  (acc, field) => ({ ...acc, [field.key]: field.label }),
  {} as Record<FieldKey, string>
);

export const REQUIRED_FIELDS: FieldKey[] = ALL_FIELDS.filter((field) => field.required).map(
  (field) => field.key
);

export function emptyEmployeeData(): EmployeeData {
  return {
    fullName: '',
    hiringNumber: '',
    dateOfBirth: '',
    maritalStatus: '',
    nationalId: '',
    grade: '',
    gradeDate: '',
    rank: '',
    rankDate: '',
    lastCheckpoint: '',
    inspectorName: '',
    inspectionDate: '',
    lastCertificate: '',
    specialization: '',
    issuingInstitution: '',
    certificateCity: '',
    certificateDate: '',
  };
}

/** يحوّل أي كائن قادم من التخزين إلى بيانات كاملة الحقول. */
export function normalizeEmployeeData(data?: Partial<EmployeeData> | null): EmployeeData {
  const base = emptyEmployeeData();
  if (!data) return base;

  for (const field of ALL_FIELDS) {
    const value = data[field.key];
    base[field.key] = typeof value === 'string' ? value : '';
  }
  if (typeof data.submittedAt === 'string') base.submittedAt = data.submittedAt;
  if (typeof data.updatedAt === 'string') base.updatedAt = data.updatedAt;
  return base;
}

/** نسبة إكمال الاستمارة من 0 إلى 100. */
export function completionRate(data?: EmployeeData | null): number {
  if (!data) return 0;
  const filled = ALL_FIELDS.filter((field) => (data[field.key] ?? '').trim() !== '').length;
  return Math.round((filled / ALL_FIELDS.length) * 100);
}
