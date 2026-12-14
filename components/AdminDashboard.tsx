'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ALL_FIELDS, FIELD_GROUPS } from '@/lib/fields';
import type { AdminOverview } from '@/lib/format';
import { formatDateTime, statusClasses, statusLabel } from '@/lib/format';
import type { Summary } from '@/lib/summary';

type FilterKey = 'all' | 'pending' | 'draft' | 'completed';

const STORAGE_KEY = 'admin_token';

const STATUS_ORDER: Record<string, number> = { pending: 0, draft: 1, completed: 2 };

function Progress({ percent }: { percent: number }) {
  const color = percent >= 100 ? 'bg-emerald-500' : percent >= 50 ? 'bg-primary-500' : 'bg-amber-400';
  return (
    <div className="flex min-w-[110px] items-center gap-2">
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${percent}%` }} />
      </div>
      <span className="w-9 text-left text-[11px] font-semibold text-slate-500">{percent}%</span>
    </div>
  );
}

function Kpi({ label, value, tone, hint }: { label: string; value: string | number; tone: string; hint?: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-extrabold ${tone}`}>{value}</p>
      {hint ? <p className="mt-0.5 text-[11px] text-slate-400">{hint}</p> : null}
    </div>
  );
}

export default function AdminDashboard({ token: initialToken }: { token: string }) {
  // الرمز السري: من الرابط مرة واحدة، ثم يُخزَّن في sessionStorage للتصدير من نفس الدخلة
  const token = useMemo(() => {
    if (initialToken) {
      window.sessionStorage.setItem(STORAGE_KEY, initialToken);
      return initialToken;
    }
    return window.sessionStorage.getItem(STORAGE_KEY) ?? '';
  }, [initialToken]);

  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [openPanel, setOpenPanel] = useState<'add' | 'links' | 'settings' | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [namesInput, setNamesInput] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [adminName, setAdminName] = useState('');
  const importRef = useRef<HTMLInputElement>(null);

  const query = useMemo(() => (token ? `?token=${encodeURIComponent(token)}` : ''), [token]);

  // عند الدخول بكلمة المرور (دون رابط سري) تُستعمل جلسة الكوكي بدل تمرير الرمز في الرابط
  const exportBase = useMemo(() => (token ? `/api/admin/export${query}` : '/api/admin/report'), [token, query]);
  /** رابط التصدير: بالجلسة (بدون رمز في الرابط) أو بالرابط السري */
  const exportHref = (format: 'excel' | 'pdf' | 'print') =>
    token ? `${exportBase}?format=${format}${format === 'pdf' ? '#print' : ''}` : `${exportBase}?format=${format}`;

  /** يفتح تقرير الطباعة في تبويب جديد، وإن منع المتصفح النبثب (popup) يفتحه في نفس التبويب. */
  const openReport = useCallback((url: string) => {
    const popup = window.open(url, '_blank', 'noopener');
    if (!popup) window.location.assign(url);
  }, []);

  const flash = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 3500);
  }, []);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/admin/overview${query}`, { cache: 'no-store' });
      if (response.status === 401) {
        setUnauthorized(true);
        return;
      }
      if (!response.ok) throw new Error('تعذر تحميل البيانات');
      const payload = (await response.json()) as AdminOverview;
      setData(payload);
      setCompanyName(payload.companyName);
      setAdminName(payload.adminName);
      setUnauthorized(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل البيانات');
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    void load();
  }, [load]);

  async function mutate(body: Record<string, unknown>) {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/admin/employees${query}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = (await response.json()) as { error?: string; created?: Array<{ name: string }> };
      if (!response.ok) throw new Error(payload.error || 'فشلت العملية');
      await load();
      return payload;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشلت العملية');
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function handleAdd(event: React.FormEvent) {
    event.preventDefault();
    const names = namesInput
      .split(/\r?\n|,|;|\t/)
      .map((name) => name.trim())
      .filter(Boolean);
    if (names.length === 0) return;
    const result = await mutate({ action: 'add', names });
    if (result?.created) {
      setNamesInput('');
      setOpenPanel('links');
      flash(`تم إنشاء ${result.created.length} رابط بنجاح`);
    }
  }

  async function handleCopy(text: string, label = 'تم نسخ الرابط') {
    try {
      await navigator.clipboard.writeText(text);
      flash(label);
    } catch {
      flash('تعذر النسخ — انسخ الرابط يدوياً');
    }
  }

  async function handleImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      let parsed: unknown = JSON.parse(text);
      if (parsed && typeof parsed === 'object' && 'employees' in (parsed as object)) {
        parsed = (parsed as { employees: unknown }).employees;
      }
      if (!Array.isArray(parsed)) throw new Error('بنية الملف غير متوقعة');
      const response = await fetch(`/api/admin/restore${query}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employees: parsed }),
      });
      const result = (await response.json()) as { added?: number; skipped?: number; error?: string };
      if (!response.ok) throw new Error(result.error || 'فشل الاستيراد');
      await load();
      flash(`تم استيراد ${result.added ?? 0} موظف${result.skipped ? ` (تخطي ${result.skipped})` : ''}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل استيراد الملف');
    }
  }

  async function handleSaveSettings(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch(`/api/admin/config${query}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyName, adminName }),
    });
    if (response.ok) {
      flash('تم حفظ الإعدادات');
      await load();
    } else {
      setError('تعذر حفظ الإعدادات');
    }
  }

  const filtered = useMemo(() => {
    if (!data) return [];
    const term = search.trim();
    return data.employees
      .filter((employee) => (filter === 'all' ? true : employee.status === filter))
      .filter((employee) => {
        if (!term) return true;
        const haystack = [employee.name, employee.data.fullName, employee.data.hiringNumber, employee.data.nationalId]
          .join(' ')
          .toLowerCase();
        return haystack.includes(term.toLowerCase());
      })
      .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.name.localeCompare(b.name, 'ar'));
  }, [data, filter, search]);

  const selected = data?.employees.find((employee) => employee.id === selectedId) ?? null;
  const allLinks = data ? data.employees.map((employee) => `${employee.name}\t${employee.url}`).join('\n') : '';

  if (unauthorized) {
    return (
      <main className="flex min-h-screen items-center justify-center px-5">
        <div className="card w-full max-w-md p-8 text-center">
          <h1 className="text-xl font-extrabold text-slate-900">الوصول غير مصرح</h1>
          <p className="mt-2 text-sm text-slate-600">
            هذا يشير إلى أنه لا توجد جلسة نشطة. سجّل الدخول بكلمة المرور أو استخدم الرابط السري الخاص بك.
          </p>
          <a
            href="/login"
            className="mt-5 inline-flex rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700"
          >
            تسجيل الدخول
          </a>
        </div>
      </main>
    );
  }

  const summary: Summary | undefined = data?.summary;

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/80 backdrop-blur no-print">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-lg font-extrabold text-white">
              إ
            </div>
            <div>
              <h1 className="text-base font-extrabold text-slate-900">لوحة تحكم الإدارة</h1>
              <p className="text-[11px] text-slate-500">{data?.companyName ?? 'جارٍ التحميل…'}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={exportHref('excel')}
              download={`employees-${new Date().toISOString().slice(0, 10)}.xlsx`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
            >
              ⬇ تصدير Excel
            </a>
            <a
              href={exportHref('pdf')}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-slate-900"
            >
              ⬇ تصدير PDF
            </a>
            <button
              type="button"
              onClick={() => openReport(exportHref('print'))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              🖨 طباعة / PDF
            </button>
            <button
              type="button"
              onClick={() => setOpenPanel(openPanel === 'settings' ? null : 'settings')}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              ⚙ الإعدادات
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-5 px-4 pt-6 md:px-8">
        {notice ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
            {notice}
          </div>
        ) : null}
        {error ? (
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
            <span>{error}</span>
            <button type="button" onClick={() => setError('')} className="text-xs font-bold underline">
              إغلاق
            </button>
          </div>
        ) : null}

        {openPanel === 'settings' ? (
          <form onSubmit={handleSaveSettings} className="card grid gap-3 p-5 sm:grid-cols-[1fr_1fr_auto]">
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-medium text-slate-600">اسم الشركة / الإدارة</span>
              <input
                value={companyName}
                onChange={(event) => setCompanyName(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-primary-500"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-medium text-slate-600">اسم المدير</span>
              <input
                value={adminName}
                onChange={(event) => setAdminName(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-primary-500"
              />
            </label>
            <button type="submit" className="self-end rounded-lg bg-primary-600 px-4 py-2 text-sm font-bold text-white">
              حفظ
            </button>
          </form>
        ) : null}

        <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Kpi label="إجمالي الموظفين" value={summary?.total ?? 0} tone="text-slate-900" hint="جميع الروابط المنشأة" />
          <Kpi label="أرسلوا الاستمارة" value={summary?.submitted ?? 0} tone="text-emerald-600" hint="ملأوا من مرة" />
          <Kpi label="في الانتظار" value={summary?.pending ?? 0} tone="text-amber-600" hint="لم يبدأوا بعد" />
          <Kpi label="نسبة الملء" value={`${summary?.completionPercent ?? 0}%`} tone="text-primary-600" hint="من أجابوا" />
          <Kpi
            label="مكتملة كلياً"
            value={`${summary?.allFieldsPercent ?? 0}%`}
            tone="text-indigo-600"
            hint="كل الحقول ممتلئة"
          />
        </section>

        <section className="card no-print overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setOpenPanel(openPanel === 'add' ? null : 'add')}
                className="rounded-lg bg-primary-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-primary-700"
              >
                + إضافة موظفين
              </button>
              <button
                type="button"
                onClick={() => setOpenPanel(openPanel === 'links' ? null : 'links')}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                🔗 الروابط
              </button>
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                ⤒ استيراد نسخة احتياطية
              </button>
              <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={handleImport} />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="بحث بالاسم أو رقم التأجير…"
                className="w-56 rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-primary-500"
              />
              <div className="flex rounded-lg border border-slate-200 p-0.5">
                {(
                  [
                    ['all', `الكل (${summary?.total ?? 0})`],
                    ['pending', `انتظار (${summary?.pending ?? 0})`],
                    ['draft', `ناقصة (${summary?.draft ?? 0})`],
                    ['completed', `مكتملة (${summary?.completed ?? 0})`],
                  ] as Array<[FilterKey, string]>
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition ${
                      filter === key ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {openPanel === 'add' ? (
            <form onSubmit={handleAdd} className="border-b border-slate-100 bg-slate-50/60 p-4">
              <label className="block text-xs font-semibold text-slate-700">
                أسماء الموظفين — كل اسم في سطر، أو مفصولة بفاصلة
              </label>
              <textarea
                value={namesInput}
                onChange={(event) => setNamesInput(event.target.value)}
                rows={4}
                placeholder={'محمد العلوي\nفاطمة الزهراء بناني\nأحمد الإدريسي'}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-primary-500"
              />
              <div className="mt-2 flex items-center justify-between">
                <p className="text-[11px] text-slate-500">
                  سيُولَّد رابط خاص لكل موظف تلقائياً، ويظهر في قائمة الروابط.
                </p>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-primary-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
                >
                  {busy ? 'جارٍ الإنشاء…' : 'إنشاء الروابط'}
                </button>
              </div>
            </form>
          ) : null}

          {openPanel === 'links' ? (
            <div className="border-b border-slate-100 bg-slate-50/60 p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-700">روابط جميع الموظفين</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(allLinks, 'تم نسخ كل الروابط')}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700"
                  >
                    نسخ الكل
                  </button>
                  <a
                    href={exportHref('excel')}
                    download={`employees-${new Date().toISOString().slice(0, 10)}.xlsx`}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700"
                  >
                    تنزيل Excel
                  </a>
                </div>
              </div>
              <div className="max-h-64 overflow-auto rounded-lg border border-slate-200 bg-white">
                {data?.employees.length ? (
                  data.employees.map((employee) => (
                    <div
                      key={employee.id}
                      className="flex items-center justify-between gap-3 border-b border-slate-100 px-3 py-2 last:border-0"
                    >
                      <span className="w-40 truncate text-xs font-semibold text-slate-800">{employee.name}</span>
                      <code className="flex-1 truncate text-[11px] text-slate-500" dir="ltr">
                        {employee.url}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopy(employee.url)}
                        className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
                      >
                        نسخ
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="p-4 text-center text-xs text-slate-500">لا يوجد موظفون بعد.</p>
                )}
              </div>
            </div>
          ) : null}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-right text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">#</th>
                  <th className="px-4 py-3 font-semibold">الاسم المسجّل</th>
                  <th className="px-4 py-3 font-semibold">الاسم في الاستمارة</th>
                  <th className="px-4 py-3 font-semibold">رقم التأجير</th>
                  <th className="px-4 py-3 font-semibold">الدرجة / الرتبة</th>
                  <th className="px-4 py-3 font-semibold">نسبة الملء</th>
                  <th className="px-4 py-3 font-semibold">الحالة</th>
                  <th className="px-4 py-3 font-semibold">تاريخ الإرسال</th>
                  <th className="px-4 py-3 font-semibold no-print">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                      جارٍ تحميل البيانات…
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                      {data?.employees.length
                        ? 'لا توجد نتائج مطابقة للبحث أو التصفية.'
                        : 'ابدأ بإضافة الموظفين من زر «إضافة موظفين».'}
                    </td>
                  </tr>
                ) : (
                  filtered.map((employee, index) => (
                    <tr key={employee.id} className="transition hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs text-slate-400">{index + 1}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{employee.name}</td>
                      <td className="px-4 py-3 text-slate-700">{employee.data.fullName || '—'}</td>
                      <td className="px-4 py-3 text-slate-700">{employee.data.hiringNumber || '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {[employee.data.grade, employee.data.rank].filter(Boolean).join(' / ') || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <Progress percent={employee.completion} />
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusClasses(employee.status)}`}
                        >
                          {statusLabel(employee.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{formatDateTime(employee.submittedAt)}</td>
                      <td className="px-4 py-3 no-print">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedId(employee.id)}
                            className="rounded-md px-2 py-1 text-[11px] font-bold text-primary-700 hover:bg-primary-50"
                          >
                            تفاصيل
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy(employee.url)}
                            className="rounded-md px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                          >
                            نسخ الرابط
                          </button>
                          <a
                            href={employee.url}
                            target="_blank"
                            rel="noopener"
                            className="rounded-md px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                          >
                            فتح
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              const name = window.prompt('الاسم الجديد للموظف:', employee.name);
                              if (name) void mutate({ action: 'rename', id: employee.id, name });
                            }}
                            className="rounded-md px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                          >
                            تعديل الاسم
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(`حذف «${employee.name}» مع بياناته نهائياً؟`)) return;
                              const result = await mutate({ action: 'delete', id: employee.id });
                              if (result) flash('تم حذف الموظف');
                            }}
                            className="rounded-md px-2 py-1 text-[11px] font-bold text-red-600 hover:bg-red-50"
                          >
                            حذف
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {selected ? (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/40 p-4 no-print" role="dialog">
          <div className="max-h-[88vh] w-full max-w-3xl overflow-auto rounded-2xl bg-white shadow-xl">
            <div className="sticky top-0 flex items-start justify-between gap-3 border-b border-slate-100 bg-white p-5">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">{selected.data.fullName || selected.name}</h2>
                <p className="text-xs text-slate-500">
                  {selected.name} · {statusLabel(selected.status)} · نسبة الملء {selected.completion}%
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  أُرسلت {formatDateTime(selected.submittedAt)} · آخر تحديث {formatDateTime(selected.updatedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
              >
                إغلاق
              </button>
            </div>

            <div className="space-y-4 p-5">
              {!selected.submittedAt ? (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  لم يرسل هذا الموظف استمارته بعد.
                </p>
              ) : null}

              {FIELD_GROUPS.map((group) => (
                <section key={group.id}>
                  <h3 className="mb-2 text-xs font-bold text-primary-700">{group.title}</h3>
                  <dl className="grid gap-2 sm:grid-cols-2">
                    {group.fields.map((field) => (
                      <div key={field.key} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                        <dt className="text-[11px] text-slate-500">{field.label}</dt>
                        <dd className="text-sm font-semibold text-slate-800">{selected.data[field.key] || '—'}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <code className="truncate text-[11px] text-slate-500" dir="ltr">
                  {selected.url}
                </code>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(selected.url)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-[11px] font-bold text-slate-700"
                  >
                    نسخ الرابط
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm('سيتم تعطيل الرابط القديم وإنشاء رابط جديد.')) return;
                      const result = (await mutate({ action: 'regenerate', id: selected.id })) as { ok?: boolean } | null;
                      if (result) flash('تم إنشاء رابط جديد');
                    }}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-[11px] font-bold text-slate-700"
                  >
                    رابط جديد
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm('مسح بيانات الموظف وإعادة تعيين الاستمارة؟')) return;
                      const result = await mutate({ action: 'reset', id: selected.id });
                      if (result) {
                        setSelectedId(null);
                        flash('تمت إعادة تعيين الاستمارة');
                      }
                    }}
                    className="rounded-lg border border-amber-300 px-3 py-1.5 text-[11px] font-bold text-amber-700"
                  >
                    إعادة تعيين
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <footer className="mx-auto mt-8 max-w-7xl px-4 text-center text-[11px] text-slate-400 md:px-8 no-print">
        يحتوي التصدير على {ALL_FIELDS.length} حقلاً لكل موظف · ملف Excel يتضمن ورقة البيانات وورقة الإحصائيات وورقة
        الروابط · الطباعة مصممة بصيغة A4.
      </footer>
    </div>
  );
}
