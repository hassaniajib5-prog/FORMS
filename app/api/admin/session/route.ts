import type { NextRequest } from 'next/server';
import { ADMIN_COOKIE, isValidAccessToken, verifySessionCookie } from '@/lib/auth';

/** تحقق سريع لصلاحية الرابط السري أو الجلسة دون كشف البيانات. */
export async function GET(request: NextRequest) {
  const token = new URL(request.url).searchParams.get('token');
  const sessionValid = verifySessionCookie(request.cookies.get(ADMIN_COOKIE)?.value);
  const valid = sessionValid || (await isValidAccessToken(token));

  return Response.json(
    { valid, session: sessionValid },
    { status: valid ? 200 : 401, headers: { 'Cache-Control': 'no-store' } }
  );
}
