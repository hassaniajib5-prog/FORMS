import type { NextRequest } from 'next/server';
import { ADMIN_COOKIE, isValidAccessToken, verifySessionCookie } from '@/lib/auth';
import { importEmployees } from '@/lib/storage';

export type BackupEntry = {
  id?: string;
  name?: string;
  token?: string;
  createdAt?: string;
  data?: Record<string, unknown>;
};

/** استعادة نسخة احتياطية (JSON يحتوي قائمة employees). */
export async function POST(request: NextRequest) {
  const token = new URL(request.url).searchParams.get('token');
  const sessionValid = verifySessionCookie(request.cookies.get(ADMIN_COOKIE)?.value);
  if (!sessionValid && !(await isValidAccessToken(token))) {
    return Response.json({ error: 'غير مصرح' }, { status: 401 });
  }

  let body: { employees?: BackupEntry[] } | BackupEntry[];
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'ملف غير صالح' }, { status: 400 });
  }

  const entries = Array.isArray(body) ? body : Array.isArray(body?.employees) ? body.employees : null;
  if (!entries) return Response.json({ error: 'بنية الملف غير متوقعة' }, { status: 400 });

  const sanitized = entries
    .filter((entry): entry is BackupEntry => Boolean(entry) && typeof entry === 'object')
    .map((entry) => ({
      id: typeof entry.id === 'string' ? entry.id : undefined,
      name: typeof entry.name === 'string' ? entry.name : undefined,
      token: typeof entry.token === 'string' ? entry.token : undefined,
      createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : undefined,
    }));

  const result = await importEmployees(sanitized);
  return Response.json({ ok: true, ...result });
}
