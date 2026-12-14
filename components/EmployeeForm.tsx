'use client';

import { useMemo, useState } from 'react';
import { FIELD_GROUPS } from '@/lib/fields';

export interface FormValues {
  [key: string]: string;
}

export function validateValues(values: FormValues): { errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  for (const group of FIELD_GROUPS) {
    for (const field of group.fields) {
      const value = (values[field.key] ?? '').trim();
      if (field.required && !value) errors[field.key] = 'هذا الحقل مطلوب';
      if (field.type === 'date' && value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        errors[field.key] = 'تاريخ غير صالح';
      }
      if (field.type === 'select' && value && field.options && !field.options.includes(value)) {
        errors[field.key] = 'قيمة غير صالحة';
      }
    }
  }

  return { errors };
}

export function totalFields(): number {
  return FIELD_GROUPS.reduce((acc, group) => acc + group.fields.length, 0);
}

export function EmployeeForm({
  initialValues,
  token,
  employeeName,
  companyName,
  meta,
}: {
  initialValues: FormValues;
  token: string;
  employeeName: string;
  companyName: string;
  meta?: { submittedAt?: string; updatedAt?: string };
}) {
  const [values, setValues] = useState<FormValues>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [serverError, setServerError] = useState('');
  const [dirty, setDirty] = useState(false);

  const filled = useMemo(
    () => FIELD_GROUPS.flatMap((group) => group.fields).filter((field) => (values[field.key] ?? '').trim()).length,
    [values]
  );
  const progress = Math.round((filled / totalFields()) * 100);

  function update(key: string, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError('');

    const { errors: clientErrors } = validateValues(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      const firstKey = Object.keys(clientErrors)[0];
      document.getElementById(`field-${firstKey}`)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`/api/employee/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const payload = (await response.json()) as { errors?: Record<string, string>; error?: string };

      if (response.status === 422 && payload.errors) {
        setErrors(payload.errors);
        const firstKey = Object.keys(payload.errors)[0];
        document.getElementById(`field-${firstKey}`)?.focus();
      } else if (!response.ok) {
        throw new Error(payload.error || 'تعذر إرسال الاستمارة');
      } else {
        setSavedAt(new Date().toISOString());
        setDirty(false);
      }
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'تعذر إرسال الاستمارة، أعد المحاولة');
    } finally {
      setSubmitting(false);
    }
  }

  const formatDate = (value?: string | null) =>
    value ? new Intl.DateTimeFormat('ar-MA', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(value)) : null;

  const formattedSubmitted = formatDate(meta?.submittedAt);
  const formattedUpdated = meta?.updatedAt ? formatDate(meta.updatedAt) : null;

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <header className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-wide text-primary-600">{companyName}</p>
            <h1 className="mt-1 text-2xl font-extrabold text-slate-900">استمارة المعلومات الإدارية</h1>
            <p className="mt-1 text-sm text-slate-500">الموظف: {employeeName}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-4 py-3 text-center">
            <p className="text-[11px] text-slate-500">نسبة التعبئة</p>
            <p className="text-xl font-extrabold text-primary-700">{progress}%</p>
            <p className="text-[11px] text-slate-400">
              {filled} / {totalFields()} حقل
            </p>
          </div>
        </div>
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-primary-500 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        {formattedSubmitted ? (
          <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs leading-5 text-emerald-700">
            أرسلت استمارتك في {formattedSubmitted}
            {formattedUpdated ? ` · آخر تعديل ${formattedUpdated}` : ''}. يمكنك تعديل البيانات وإعادة الإرسال.
          </p>
        ) : null}
      </header>

      {FIELD_GROUPS.map((group, groupIndex) => (
        <section key={group.id} className="card animate-fade-in p-6" style={{ animationDelay: `${groupIndex * 60}ms` }}>
          <div className="mb-4 border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">{group.title}</h2>
            <p className="text-xs text-slate-500">{group.description}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {group.fields.map((field) => {
              const id = `field-${field.key}`;
              const value = values[field.key] ?? '';
              const invalid = Boolean(errors[field.key]);
              const inputClass = `w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
                invalid
                  ? 'border-red-300 bg-red-50/40 focus:border-red-400 focus:ring-2 focus:ring-red-100'
                  : 'border-slate-300 focus:border-primary-500 focus:ring-2 focus:ring-primary-100'
              }`;

              return (
                <div key={field.key} className={field.wide ? 'sm:col-span-2' : undefined}>
                  <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
                    {field.label}
                    {field.required ? <span className="text-red-500"> *</span> : null}
                  </label>

                  {field.type === 'select' ? (
                    <select
                      id={id}
                      name={field.key}
                      value={value}
                      onChange={(event) => update(field.key, event.target.value)}
                      className={inputClass}
                    >
                      <option value="">— اختر —</option>
                      {field.options?.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={id}
                      name={field.key}
                      type={field.type === 'date' ? 'date' : 'text'}
                      value={value}
                      placeholder={field.placeholder}
                      maxLength={field.type === 'date' ? undefined : 120}
                      onChange={(event) => update(field.key, event.target.value)}
                      className={inputClass}
                    />
                  )}

                  {invalid ? <p className="mt-1 text-xs text-red-600">{errors[field.key]}</p> : null}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {serverError ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{serverError}</p>
      ) : null}

      <div className="card flex flex-col items-center justify-between gap-3 p-5 sm:flex-row">
        <p className="text-xs text-slate-500">
          تأكد من صحة البيانات قبل الإرسال. الحقول المشيرة بـ <span className="font-bold text-red-500">*</span> مطلوبة.
        </p>
        <div className="flex items-center gap-3">
          {savedAt && !dirty ? (
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              تم الحفظ بنجاح ✓
            </span>
          ) : null}
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-primary-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-primary-700 disabled:opacity-60"
          >
            {submitting ? 'جارٍ الإرسال…' : meta?.submittedAt ? 'تحديث البيانات' : 'إرسال الاستمارة'}
          </button>
        </div>
      </div>
    </form>
  );
}
