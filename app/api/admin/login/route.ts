import type { NextRequest } from 'next/server';
import { checkPassword, createSessionCookie } from '@/lib/auth';
import { serializeCookie } from '@/lib/cookies';

export async function POST(request: NextRequest) {
  let password = '';
  try {
    const body = await request.json();
    password = typeof body?.password === 'string' ? body.password : '';
  } catch {
    return Response.json({ error: 'طلب غير صالح' }, { status: 400 });
  }

  if (!checkPassword(password)) {
    return Response.json({ error: 'كلمة المرور غير صحيحة' }, { status: 401 });
  }

  const session = createSessionCookie();

  return Response.json(
    { ok: true },
    {
      headers: {
        'Set-Cookie': serializeCookie(session.name, session.value, session.options),
      },
    }
  );
}
