/** اسم كوكي جلسة المدير. */
export const ADMIN_COOKIE = 'admin_session';

/** بناء ترويسة Set-Cookie بسيطة متوافقة مع NextResponse. */
export function serializeCookie(name: string, value: string, options: Record<string, unknown>): string {
  const parts = [`${name}=${value}`, 'Path=/', 'SameSite=Lax', 'HttpOnly'];

  if (typeof options.maxAge === 'number') parts.push(`Max-Age=${Math.floor(options.maxAge)}`);
  if (options.secure) parts.push('Secure');

  return parts.join('; ');
}
