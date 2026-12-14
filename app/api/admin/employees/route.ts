import type { NextRequest } from 'next/server';
import { ADMIN_COOKIE, isValidAccessToken, verifySessionCookie } from '@/lib/auth';
import {
  addEmployees,
  deleteEmployee,
  regenerateToken,
  renameEmployee,
  resetEmployeeData,
  updateConfig,
} from '@/lib/storage';

type Action =
  | { action: 'add'; names: string[] }
  | { action: 'rename'; id: string; name: string }
  | { action: 'regenerate'; id: string }
  | { action: 'reset'; id: string }
  | { action: 'delete'; id: string }
  | { action: 'config'; companyName?: string; adminName?: string };

export async function POST(request: NextRequest) {
  const token = new URL(request.url).searchParams.get('token');

  const sessionValid = verifySessionCookie(request.cookies.get(ADMIN_COOKIE)?.value);
  if (!sessionValid && !(await isValidAccessToken(token))) {
    return Response.json({ error: 'غير مصرح' }, { status: 401 });
  }

  let body: Action;
  try {
    body = (await request.json()) as Action;
  } catch {
    return Response.json({ error: 'طلب غير صالح' }, { status: 400 });
  }

  try {
    switch (body?.action) {
      case 'add': {
        const names = Array.isArray(body.names) ? body.names.slice(0, 300).map((name) => String(name)) : [];
        const created = await addEmployees(names, request);
        return Response.json({ ok: true, created });
      }
      case 'rename': {
        const name = String(body.name ?? '').trim().slice(0, 120);
        if (!name) return Response.json({ error: 'الاسم مطلوب' }, { status: 400 });
        const employee = await renameEmployee(String(body.id), name);
        return employee
          ? Response.json({ ok: true })
          : Response.json({ error: 'الموظف غير موجود' }, { status: 404 });
      }
      case 'regenerate': {
        const employee = await regenerateToken(String(body.id));
        return employee
          ? Response.json({ ok: true, token: employee.token })
          : Response.json({ error: 'الموظف غير موجود' }, { status: 404 });
      }
      case 'reset': {
        const employee = await resetEmployeeData(String(body.id));
        return employee
          ? Response.json({ ok: true })
          : Response.json({ error: 'الموظف غير موجود' }, { status: 404 });
      }
      case 'delete': {
        await deleteEmployee(String(body.id));
        return Response.json({ ok: true });
      }
      case 'config': {
        const config = await updateConfig({
          companyName: String(body.companyName ?? '').trim().slice(0, 120) || undefined,
          adminName: String(body.adminName ?? '').trim().slice(0, 120) || undefined,
        });
        return Response.json({ ok: true, config });
      }
      default:
        return Response.json({ error: 'إجراء غير معروف' }, { status: 400 });
    }
  } catch {
    return Response.json({ error: 'حدث خطأ غير متوقع، أعد المحاولة' }, { status: 500 });
  }
}
