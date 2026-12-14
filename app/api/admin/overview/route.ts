import type { NextRequest } from 'next/server';
import { ADMIN_COOKIE, isValidAccessToken, verifySessionCookie } from '@/lib/auth';
import { getConfig, getAllEmployees } from '@/lib/storage';
import { summarize, toEmployeeRow } from '@/lib/analytics';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token');

  const sessionValid = verifySessionCookie(request.cookies.get(ADMIN_COOKIE)?.value);
  if (!sessionValid && !(await isValidAccessToken(token))) {
    return Response.json({ error: 'غير مصرح' }, { status: 401 });
  }

  const [employees, config] = await Promise.all([getAllEmployees(), getConfig()]);
  const rows = employees.map((employee) =>
    toEmployeeRow(employee, `${url.origin}/employee/${employee.token}`)
  );

  return Response.json(
    {
      employees: rows,
      summary: summarize(rows.map((row) => row.status)),
      companyName: config.companyName,
      adminName: config.adminName,
      exportedAt: new Date().toISOString(),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
