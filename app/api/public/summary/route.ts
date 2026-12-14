import { getAllEmployees } from '@/lib/storage';
import { summarize, toEmployeeRow } from '@/lib/analytics';

export const dynamic = 'force-dynamic';

/**
 * ملخص عام آمن بدون أي بيانات شخصية — يُستعمل في الصفحة الرئيسية
 * لعرض حالة الملء فقط (عدد الموظفين والنسبة).
 */
export async function GET() {
  const employees = await getAllEmployees();
  const rows = employees.map((employee) => toEmployeeRow(employee, ''));
  const { completed, draft, completionPercent, pending, submitted, total } = summarize(
    rows.map((row) => row.status)
  );

  return Response.json(
    { total, submitted, pending, completed, draft, completionPercent },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
