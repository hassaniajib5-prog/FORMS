import type { NextRequest } from 'next/server';
import { ADMIN_COOKIE, isValidAccessToken, verifySessionCookie } from '@/lib/auth';
import { getAllEmployees, getConfig } from '@/lib/storage';
import { exportToExcel } from '@/lib/excel';
import { generateReportHtml } from '@/lib/pdf';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token');
  const format = (url.searchParams.get('format') ?? 'excel').toLowerCase();

  const sessionValid = verifySessionCookie(request.cookies.get(ADMIN_COOKIE)?.value);
  if (!sessionValid && !(await isValidAccessToken(token))) {
    return Response.json({ error: 'غير مصرح' }, { status: 401 });
  }

  const [employees, config] = await Promise.all([getAllEmployees(), getConfig()]);
  const stamp = new Date().toISOString().slice(0, 10);

  if (format === 'excel' || format === 'xlsx') {
    const buffer = exportToExcel(employees, config.companyName);
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="employees-${stamp}.xlsx"`,
        'Content-Length': String(buffer.byteLength),
        'Cache-Control': 'no-store',
      },
    });
  }

  if (format === 'pdf' || format === 'print') {
    // التقرير صفحة HTML مستقلة تُطيع نفسها: عند format=pdf تُفتح نافذة الطباعة تلقائياً
    // ومنها يُحفظ الملف بصيغة PDF، وعند format=print يفتح المستخدم الطباعة يدوياً.
    const html = generateReportHtml(employees, config.companyName, { autoPrint: format === 'pdf' });
    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Disposition': `inline; filename="employees-report-${stamp}.html"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  return Response.json({ error: 'صيغة غير مدعومة' }, { status: 400 });
}