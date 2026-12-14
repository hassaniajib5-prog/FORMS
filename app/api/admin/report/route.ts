import type { NextRequest } from 'next/server';
import { ADMIN_COOKIE, getAdminPassword, isValidAccessToken, verifySessionCookie } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * يفتح تقرير التصدير عبر جلسة الكوكي بدل تمرير الرمز في الرابط،
 * فيبقى الرمز السري خارج سجل الخادم وخارج «سجل التنقل» في المتصفح.
 * يبقى تمرير token=… مدعوماً للنسخ الاحتياطي.
 */
export async function GET(request: NextRequest) {
  const format = (request.nextUrl.searchParams.get('format') ?? 'excel').toLowerCase();
  const passedToken = request.nextUrl.searchParams.get('token') ?? undefined;

  const sessionValid = verifySessionCookie(request.cookies.get(ADMIN_COOKIE)?.value);
  if (!sessionValid && !getAdminPassword() && !(await isValidAccessToken(passedToken))) {
    return Response.json({ error: 'غير مصرح' }, { status: 401 });
  }

  const target = new URL('/api/admin/export', request.url);
  target.searchParams.set('format', format);
  if (passedToken) target.searchParams.set('token', passedToken);

  const hash = format === 'pdf' ? '#print' : '';
  return new Response(null, {
    status: 303,
    headers: {
      Location: `${target.pathname}${target.search}${hash}`,
      'Cache-Control': 'no-store',
    },
  });
}
