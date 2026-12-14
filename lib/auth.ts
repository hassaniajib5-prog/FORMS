import crypto from 'crypto';
import { getConfig } from './storage';
import { ADMIN_COOKIE } from './cookies';

export { ADMIN_COOKIE };

function sign(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

function timingSafeEqual(a: string, b: string): boolean {
  const bufferA = Buffer.from(a);
  const bufferB = Buffer.from(b);
  if (bufferA.length !== bufferB.length) return false;
  return crypto.timingSafeEqual(bufferA, bufferB);
}

export function getAdminPassword(): string | null {
  const password = process.env.ADMIN_PASSWORD?.trim();
  return password ? password : null;
}

export function checkPassword(input: string): boolean {
  const password = getAdminPassword();
  if (!password || typeof input !== 'string') return false;
  return timingSafeEqual(input, password);
}

/** يُقبل إذا طابق ADMIN_TOKEN أو الرابط السري المحفوظ في قاعدة البيانات. */
export async function isValidAccessToken(input: string | undefined | null): Promise<boolean> {
  if (!input) return false;
  if (process.env.ADMIN_TOKEN && timingSafeEqual(input, process.env.ADMIN_TOKEN)) return true;

  const { adminToken } = await getConfig();
  if (adminToken && timingSafeEqual(input, adminToken)) return true;
  return false;
}

/** إنشاء جلسة مدير موقّعة صالحة لمدة 7 أيام. */
export function createSessionCookie(): { name: string; value: string; options: Record<string, unknown> } {
  const secret = process.env.ADMIN_TOKEN || process.env.ADMIN_PASSWORD || 'dev-only-secret';
  const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const payload = String(expiresAt);
  const value = `${payload}.${sign(payload, secret)}`;

  return {
    name: ADMIN_COOKIE,
    value,
    options: {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60,
      secure: false,
    },
  };
}

export function verifySessionCookie(value: string | undefined): boolean {
  if (!value) return false;
  const [payload, signature] = value.split('.');
  if (!payload || !signature) return false;

  const secret = process.env.ADMIN_TOKEN || process.env.ADMIN_PASSWORD || 'dev-only-secret';
  if (!timingSafeEqual(signature, sign(payload, secret))) return false;

  const expiresAt = Number(payload);
  return Number.isFinite(expiresAt) && expiresAt > Date.now();
}
