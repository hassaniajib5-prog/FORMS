'use client';

import { useEffect, useMemo, useState } from 'react';

interface SummaryResponse {
  total: number;
  submitted: number;
  pending: number;
  completed: number;
  draft: number;
  completionPercent: number;
}

const EMPTY: SummaryResponse = {
  total: 0,
  submitted: 0,
  pending: 0,
  completed: 0,
  draft: 0,
  completionPercent: 0,
};

export default function HomePage() {
  const [summary, setSummary] = useState<SummaryResponse>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    fetch('/api/public/summary', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('unavailable'))))
      .then((data: SummaryResponse) => {
        if (!cancelled) setSummary(data);
      })
      .catch(() => {
        if (!cancelled) setError('تعذر تحميل المؤشرات. تأكد من تشغيل الخادم.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const progress = useMemo(() => Math.min(100, Math.max(0, summary.completionPercent)), [summary.completionPercent]);

  const indicators = [
    { label: 'إجمالي الموظفين', value: summary.total, tone: 'text-slate-900' },
    { label: 'أرسلوا الاستمارة', value: summary.submitted, tone: 'text-emerald-600' },
    { label: 'في الانتظار', value: summary.pending, tone: 'text-amber-600' },
    { label: 'استمارات مكتملة', value: summary.completed, tone: 'text-primary-600' },
  ];

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-10 px-5 py-14 md:px-8">
      <header className="animate-slide-up text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-primary-200 bg-primary-50 px-4 py-1 text-xs font-medium text-primary-700">
          منصة تجميع المعلومات الإدارية
        </span>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 md:text-4xl">
          تتبّع ملء بيانات الموظفين في مكان واحد
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-slate-600">
          أرسل لكل موظف رابطاً خاصاً به لملء بياناته الإدارية، وتابع نسبة الملء، وصدّر النتائج بصيغة Excel أو اطبعها
          مباشرة بصيغة PDF.
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-[1.1fr_1fr]">
        <div className="card animate-fade-in p-6">
          <h2 className="text-lg font-bold text-slate-900">مدير الموارد البشرية</h2>
          <p className="mt-2 text-sm text-slate-600">
            ادخل إلى لوحة التحكم لإنشاء روابط الموظفين، تتبّع الملء، وتصدير النتائج.
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <a
              href="/login"
              className="inline-flex items-center justify-center rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700"
            >
              دخول المدير
            </a>
            <a
              href="/#how"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              كيف يعمل؟
            </a>
          </div>
        </div>

        <div className="card animate-fade-in p-6">
          <h2 className="text-lg font-bold text-slate-900">حالة الملء</h2>
          {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}
          <div className="mt-4 grid grid-cols-2 gap-3">
            {indicators.map((item) => (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">{item.label}</p>
                <p className={`text-2xl font-extrabold ${item.tone}`}>{loading ? '…' : item.value}</p>
              </div>
            ))}
          </div>
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>نسبة الإكمال</span>
              <span className="font-semibold text-slate-700">{loading ? '…' : `${progress}%`}</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="grid gap-4 md:grid-cols-3">
        {[
          {
            title: '١. أضف الموظفين',
            text: 'من لوحة التحكم يقوم النظام بإنشاء رابط فريد لكل موظف تلقائياً.',
          },
          {
            title: '٢. شارك الروابط',
            text: 'انسخ الرابط أو أرسله مباشرة، ويمكن تصدير قائمة الروابط إلى Excel.',
          },
          {
            title: '٣. تتبّع وصدّر',
            text: 'تابع من ملأ استمارته، ثم صدّر البيانات إلى Excel أو اطبعها PDF.',
          },
        ].map((step) => (
          <article key={step.title} className="card card-hover p-5">
            <h3 className="text-sm font-bold text-primary-700">{step.title}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">{step.text}</p>
          </article>
        ))}
      </section>

      <footer className="mt-auto text-center text-xs text-slate-400">
        هذا الرابط مخصص للإدارة فقط، والموظفون يستخدمون روابطهم الخاصة.
      </footer>
    </main>
  );
}
