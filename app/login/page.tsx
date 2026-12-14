'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

const PENDING_PASSWORD_KEY = 'pending_admin_password';

/** اختياري: يُستخدم للتحقق من الرابط السري ثم التوجيه إلى لوحة التحكم. */
export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [autoLogin, setAutoLogin] = useState(false);

  useEffect(() => {
    const token = searchParams.get('token');

    if (!token) {
      setAutoLogin(true);
      const pending = window.sessionStorage.getItem(PENDING_PASSWORD_KEY);
      if (pending) {
        window.sessionStorage.removeItem(PENDING_PASSWORD_KEY);
        setPassword(pending);
      }
      return;
    }

    fetch(`/api/admin/access?token=${encodeURIComponent(token)}&next=${encodeURIComponent('/admin')}`, {
      cache: 'no-store',
    })
      .then(async (response) => {
        const payload = (await response.json()) as { valid?: boolean; next?: string };
        setAutoLogin(true);
        if (response.ok && payload.valid) {
          router.replace('/admin');
        } else {
          setError('الرابط السري غير صالح أو منتهي الصلاحية.');
        }
      })
      .catch(() => {
        setAutoLogin(true);
        setError('تعذر التحقق من الرابط السري.');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, searchParams]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await response.json()) as { error?: string; legalPath?: string };
      if (!response.ok) throw new Error(data.error || 'تعذر الدخول');

      // بعد ضبط الجلسة في الكوكي لا نحتاج تمرير الرمز السري في العنوان
      router.replace('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر الدخول');
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="card w-full max-w-md p-8 animate-slide-up">
        <div className="mb-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-600 text-2xl font-extrabold text-white">
            إ
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-slate-900">دخول المدير</h1>
          <p className="mt-1 text-sm text-slate-500">أدخل كلمة المرور للوصول إلى لوحة التحكم</p>
        </div>

        {!autoLogin ? (
          <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-600">جارٍ التحقق من الرابط السري…</p>
        ) : (
          <form className="space-y-4" onSubmit={handleSubmit}>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">كلمة المرور</span>
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-200"
                placeholder="••••••••"
              />
            </label>

            {error ? <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700 disabled:opacity-60"
            >
              {loading ? 'جارٍ الدخول…' : 'دخول لوحة التحكم'}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-xs leading-5 text-slate-400">
          كلمة المرور والرابط السري معرّفان في الملف{' '}
          <code className="rounded bg-slate-100 px-1">.env.local</code> كمتغيرين
          <code className="mx-1 rounded bg-slate-100 px-1">ADMIN_PASSWORD</code>
          و
          <code className="mx-1 rounded bg-slate-100 px-1">ADMIN_TOKEN</code>.
        </p>
      </div>
    </main>
  );
}
