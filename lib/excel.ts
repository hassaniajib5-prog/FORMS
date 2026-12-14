import * as XLSX from 'xlsx';
import { ALL_FIELDS, normalizeEmployeeData } from './fields';
import type { Employee } from './types';

const OPTIONAL_TRAILING: Array<'submittedAt' | 'updatedAt'> = ['submittedAt', 'updatedAt'];

function formatDate(value?: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('ar-MA', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

/** أعمدة تُقرأ من اليسار (روابط ومعرّفات لاتينية). */
function isLtrColumn(header: string): boolean {
  return header.includes('الرابط');
}

function autoWidth(headers: string[], rows: string[][]): XLSX.ColInfo[] {
  return headers.map((header, col) => {
    const longest = rows.reduce((max, row) => Math.max(max, (row[col] ?? '').length), header.length);
    return { wch: Math.min(Math.max(longest + 4, 12), 36) };
  });
}

/**
 * ينشئ ملف Excel بثلاث أوراق: بيانات الموظفين، لوحة الإحصائيات، وقائمة الروابط.
 * الملف يُفتح من اليمين إلى اليسار (RTL) لأن المعطيات بالعربية: يبدأ المستخدم من عمود الاسم.
 */
export function exportToExcel(employees: Employee[], companyName: string): Buffer {
  const headers = [
    '#',
    'الاسم (المسجل)',
    ...ALL_FIELDS.map((field) => field.label),
    ...OPTIONAL_TRAILING.map((key) => (key === 'submittedAt' ? 'تاريخ الإرسال' : 'آخر تحديث')),
    'الحالة',
  ];

  const rows = employees.map((employee, index) => {
    const data = employee.data ? normalizeEmployeeData(employee.data) : null;
    return [
      String(index + 1),
      employee.name,
      ...ALL_FIELDS.map((field) => (data ? String(data[field.key] ?? '') : '')),
      formatDate(data?.submittedAt),
      formatDate(data?.updatedAt),
      data ? 'مكتمل' : 'في الانتظار',
    ];
  });

  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  ws['!cols'] = autoWidth(headers, rows);
  ws['!autofilter'] = {
    ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: headers.length - 1 } }),
  };

  const workbook = XLSX.utils.book_new();
  // الاتجاه من اليمين إلى اليسار لكل أوراق الملف (سمة RTL في عرض المصنف)
  workbook.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(workbook, ws, 'بيانات الموظفين');

  const submitted = employees.filter((employee) => employee.data).length;
  const stats = [
    { المؤشر: 'الشركة / الإدارة', القيمة: companyName },
    { المؤشر: 'تاريخ التصدير', القيمة: formatDate(new Date().toISOString()) },
    { المؤشر: 'إجمالي الموظفين', القيمة: employees.length },
    { المؤشر: 'أكملوا الاستمارة', القيمة: submitted },
    { المؤشر: 'في الانتظار', القيمة: employees.length - submitted },
    {
      المؤشر: 'نسبة الإكمال',
      القيمة: employees.length ? `${((submitted / employees.length) * 100).toFixed(1)}%` : '0%',
    },
  ];
  const statsSheet = XLSX.utils.json_to_sheet(stats);
  statsSheet['!cols'] = [{ wch: 30 }, { wch: 40 }];
  XLSX.utils.book_append_sheet(workbook, statsSheet, 'إحصائيات');

  const links = employees.map((employee) => ({
    'اسم الموظف': employee.name,
    'الرابط الخاص': `/employee/${employee.token}`,
    'الحالة': employee.data ? 'مكتمل' : 'في الانتظار',
  }));
  const linksSheet = XLSX.utils.json_to_sheet(links);
  linksSheet['!cols'] = [{ wch: 26 }, { wch: 50 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(workbook, linksSheet, 'الروابط');

  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}
