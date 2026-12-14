import type { NextRequest } from 'next/server';
import { ADMIN_COOKIE, isValidAccessToken, verifySessionCookie } from '@/lib/auth';
import { updateConfig } from '@/lib/storage';

export async function POST(request: NextRequest) {
  const token = new URL(request.url).searchParams.get('token');

  const sessionValid = verifySessionCookie(request.cookies.get(ADMIN_COOKIE)?.value);
  if (!sessionValid && !(await isValidAccessToken(token))) {
    return Response.json({ error: 'غير مصرح' }, { status: 401 });
  }

  let body: { companyName?: string; adminName?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'طلب غير صالح' }, { status: 400 });
  }

  const config = await updateConfig({
    companyName: String(body.companyName ?? '').trim().slice(0, 120) || undefined,
    adminName: String(body.adminName ?? '').trim().slice(0, 120) || undefined,
  });

  return Response.json({ ok: true, config });
}
