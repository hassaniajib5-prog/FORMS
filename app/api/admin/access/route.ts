import type { NextRequest } from 'next/server';
import { ADMIN_COOKIE, isValidAccessToken, verifySessionCookie } from '@/lib/auth';

/**
 * يتحقق من صلاحية رابط المدير السري. عند صلاحيته يعيد التوجيه إلى /admin
 * (تبقى الصفحة تعرض الرمز مرة واحدة فقط قبل توجيه الخادم).
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token');
  const next = url.searchParams.get('next') ?? '/admin';
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/admin';

  const sessionValid = verifySessionCookie(request.cookies.get(ADMIN_COOKIE)?.value);
  const valid = sessionValid || (await isValidAccessToken(token));

  if (!valid) return Response.json({ valid: false, error: 'الرابط السري غير صالح' }, { status: 401 });
  return Response.json({ valid: true, session: sessionValid, next: safeNext });
}
