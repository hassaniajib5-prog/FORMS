import type { NextRequest } from 'next/server';
import { ADMIN_COOKIE, isValidAccessToken, verifySessionCookie } from '@/lib/auth';
import { remoteStorageInfo } from '@/lib/storage';

/**
 * تشخيص التخزين: يكشف هل التطبيق متصل بالتخزين السحابي أم لا،
 * وأي متغيرات بيئة وصلت فعلاً (بدون كشف قيمها).
 */
export async function GET(request: NextRequest) {
  const token = new URL(request.url).searchParams.get('token');
  const sessionValid = verifySessionCookie(request.cookies.get(ADMIN_COOKIE)?.value);
  if (!sessionValid && !(await isValidAccessToken(token))) {
    return Response.json({ error: 'غير مصرح' }, { status: 401 });
  }

  const { enabled, url, token: storageToken, key } = remoteStorageInfo;

  // اختبار حقيقي للكتابة في التخزين السحابي.
  let remoteTest: string = enabled ? 'ok' : 'not-configured';
  if (enabled) {
    try {
      const response = await fetch(`${url}/set/${key}:health/${Date.now()}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${storageToken}` },
      });
      remoteTest = response.ok ? 'ok' : `فشل الاتصال (${response.status})`;
    } catch (error) {
      remoteTest = `خطأ في الشبكة: ${(error as Error).message}`;
    }
  }

  const candidates = [
    'UPSTASH_REDIS_REST_URL',
    'KV_REST_API_URL',
    'REDIS_REST_API_URL',
    'STORAGE_REST_API_URL',
    'STORAGE_URL',
    'UPSTASH_REDIS_REST_TOKEN',
    'KV_REST_API_TOKEN',
    'REDIS_REST_API_TOKEN',
    'STORAGE_REST_API_TOKEN',
    'STORAGE_TOKEN',
    'ADMIN_PASSWORD',
    'ADMIN_TOKEN',
  ];
  const detected = candidates.filter((name) => Boolean(process.env[name]));

  return Response.json({
    storage: enabled ? 'سحابي دائم' : 'محلي/مؤقت — البيانات ستضيع على Vercel',
    host: url ? new URL(url).host : null,
    key,
    remoteTest,
    environmentVariablesFound: detected,
    hint: enabled
      ? 'التخزين السحابي يعمل.'
      : 'لم يُعثر على متغيرات Upstash/Vercel KV. أضفها من Settings ← Environment Variables ثم أعد النشر (Redeploy).',
  });
}
