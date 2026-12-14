import { FIELD_GROUPS } from './fields';
import type { Employee } from './types';

function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return escapeHtml(value);
  return new Intl.DateTimeFormat('ar-MA', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function groupOf(key: string) {
  return FIELD_GROUPS.find((group) => group.fields.some((field) => field.key === key));
}

/**
 * يُنشئ مستند HTML جاهزًا للطباعة أو للتحويل إلى PDF عبر متصفح المستخدم.
 * المتصفح يضمن العرض الصحيح للعربية، جدول تفصيلي عام + صفحة لكل موظف.
 */
export function generateReportHtml(
  employees: Employee[],
  companyName: string,
  options: { autoPrint?: boolean } = {}
): string {
  const exportedAt = formatDate(new Date().toISOString());
  const submitted = employees.filter((employee) => employee.data).length;

  const summaryRows = employees
    .map((employee, index) => {
      const data = employee.data;
      return `<tr>
        <td class="num">${index + 1}</td>
        <td class="strong">${escapeHtml(data?.fullName || employee.name)}</td>
        <td>${escapeHtml(data?.hiringNumber || '—')}</td>
        <td>${escapeHtml(data?.grade || '—')}</td>
        <td>${escapeHtml(data?.rank || '—')}</td>
        <td>${escapeHtml(data?.lastCheckpoint || '—')}</td>
        <td>${escapeHtml(data?.lastCertificate || '—')}</td>
        <td class="${data ? 'ok' : 'wait'}">${data ? 'مكتمل' : 'في الانتظار'}</td>
      </tr>`;
    })
    .join('');

  const details = employees
    .map((employee, index) => {
      if (!employee.data) return '';
      const groups = FIELD_GROUPS.map((group) => {
        const cells = group.fields
          .map((field, index) => {
            const value = (employee.data as unknown as Record<string, string>)[field.key];
            // إذا كان عدد الحقول فردياً يُمتد الحقل الأخير على العرض كاملاً لتجنب فجوة في الشبكة
            const wide = group.fields.length % 2 === 1 && index === group.fields.length - 1;
            return `<div class="item${wide ? ' wide' : ''}">
              <span class="label">${escapeHtml(field.label)}</span>
              <span class="value">${value ? escapeHtml(value) : '<em>—</em>'}</span>
            </div>`;
          })
          .join('');
        return `<section class="group">
          <h3>${escapeHtml(group.title)}</h3>
          <div class="grid">${cells}</div>
        </section>`;
      }).join('');

      return `<article class="sheet">
        <header class="sheet-head">
          <div>
            <h2>بطاقة الموظف — ${escapeHtml(employee.data?.fullName || employee.name)}</h2>
            <p class="muted">${escapeHtml(companyName)} · رقم ${index + 1} من ${employees.length}</p>
          </div>
          <div class="badge">مكتمل</div>
        </header>
        ${groups}
        <footer class="sheet-foot">
          <span>تاريخ الإرسال: ${formatDate(employee.data?.submittedAt)}</span>
          <span>آخر تحديث: ${formatDate(employee.data?.updatedAt)}</span>
        </footer>
      </article>`;
    })
    .filter(Boolean)
    .join('');

  const pendingList = employees
    .filter((employee) => !employee.data)
    .map((employee) => `<li>${escapeHtml(employee.name)}</li>`)
    .join('');

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>تقرير الموظفين — ${escapeHtml(companyName)}</title>
<!-- نفس خط الواجهة (Tajawal) بالأوزان المستعملة في التطبيق -->
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link
  rel="stylesheet"
  href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap"
/>
<style>
  * { box-sizing: border-box; }
  @page { size: A4; margin: 14mm; }
  body {
    font-family: "Tajawal", "Segoe UI", "Tahoma", "Arial", sans-serif;
    color: #0f172a; background: #fff; margin: 0; padding: 24px;
    line-height: 1.7; text-align: right; direction: rtl;
    -webkit-font-smoothing: antialiased; font-feature-settings: "kern" 1, "liga" 1;
  }
  .report-header { text-align: center; border-bottom: 3px solid #2563eb; padding-bottom: 16px; margin-bottom: 20px; }
  .report-header h1 { margin: 0 0 6px; font-size: 24px; font-weight: 800; }
  .report-header p { margin: 0; color: #475569; font-size: 13px; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
  .kpi { border: 1px solid #dbe0e6; border-radius: 8px; padding: 10px 12px; background: #f8fafc; }
  .kpi span { display: block; font-size: 11px; color: #64748b; }
  .kpi strong { font-size: 18px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th { background: #2563eb; color: #fff; padding: 8px; text-align: right; font-weight: 700; }
  td { border: 1px solid #dbe0e6; padding: 7px 8px; }
  tr:nth-child(even) td { background: #f8fafc; }
  td.num { text-align: center; width: 36px; }
  td.strong { font-weight: 700; }
  td.ok { color: #065f46; font-weight: 700; }
  td.wait { color: #b45309; font-weight: 700; }
  .sheet { break-inside: avoid; page-break-before: always; padding-top: 4px; }
  .sheet:first-of-type { page-break-before: auto; }
  .sheet-head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #2563eb; padding-bottom: 8px; margin-bottom: 14px; }
  .sheet-head h2 { margin: 0; font-size: 18px; font-weight: 800; }
  .muted { margin: 2px 0 0; color: #64748b; font-size: 12px; }
  .badge { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; border-radius: 999px; padding: 2px 12px; font-size: 12px; }
  .group { margin-bottom: 14px; }
  .group h3 { margin: 0 0 8px; font-size: 14px; color: #1d4ed8; font-weight: 700; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .item { border: 1px solid #dbe0e6; border-radius: 6px; padding: 7px 10px; background: #f8fafc; }
  .item.wide { grid-column: 1 / -1; }
  .label { display: block; font-size: 11px; color: #64748b; }
  .value { font-size: 13px; font-weight: 700; }
  .value em { color: #94a3b8; font-weight: 400; }
  .sheet-foot { display: flex; justify-content: space-between; margin-top: 10px; border-top: 1px dashed #cbd5e1; padding-top: 8px; font-size: 11px; color: #64748b; }
  .pending { margin-top: 18px; padding: 12px 16px; border: 1px solid #fcd34d; background: #fffbeb; border-radius: 8px; font-size: 13px; }
  .pending ul { margin: 6px 0 0; padding-inline-start: 20px; }
  .print-hint { margin-top: 18px; font-size: 12px; color: #64748b; text-align: center; }
  .print-bar { position: sticky; top: 0; z-index: 5; display: flex; justify-content: center; gap: 10px; padding: 8px 0 14px; background: #fff; }
  .print-bar button { font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; border-radius: 8px; padding: 8px 18px; border: 1px solid #2563eb; background: #2563eb; color: #fff; }
  .print-bar button.secondary { background: #fff; color: #1e40af; }
  @media print { .print-hint, .print-bar { display: none; } body { padding: 0; } }
</style>
</head>
<body>
  <div class="print-bar">
    <button type="button" onclick="window.print()">💾 حفظ بصيغة PDF</button>
    <button type="button" class="secondary" onclick="window.print()">🖨 طباعة</button>
    <button type="button" class="secondary" onclick="window.close()">إغلاق</button>
  </div>
  <div class="print-hint" style="margin:0 0 14px">
    في نافذة الطباعة اختر «الوجهة: حفظ بصيغة PDF» ثم «حفظ» للحصول على ملف PDF.
  </div>
  <div class="report-header">
    <h1>تقرير بيانات الموظفين</h1>
    <p>${escapeHtml(companyName)} · تم التصدير في ${exportedAt}</p>
  </div>

  <div class="kpis">
    <div class="kpi"><span>إجمالي الموظفين</span><strong>${employees.length}</strong></div>
    <div class="kpi"><span>أرسلوا الاستمارة</span><strong>${submitted}</strong></div>
    <div class="kpi"><span>في الانتظار</span><strong>${employees.length - submitted}</strong></div>
    <div class="kpi"><span>نسبة الإكمال</span><strong>${employees.length ? Math.round((submitted / employees.length) * 100) : 0}%</strong></div>
  </div>

  <h2 style="font-size:16px;margin:0 0 8px">جدول إجمالي</h2>
  <table>
    <thead>
      <tr>
        <th>#</th><th>الاسم الكامل</th><th>رقم التأجير</th><th>الدرجة</th><th>الرتبة</th>
        <th>آخر نقطة تفتيش</th><th>آخر شهادة</th><th>الحالة</th>
      </tr>
    </thead>
    <tbody>${summaryRows || '<tr><td colspan="8" style="text-align:center">لا يوجد موظفون</td></tr>'}</tbody>
  </table>

  ${pendingList ? `<div class="pending"><strong>لم يرسلوا استمارتهم بعد (${employees.length - submitted}):</strong><ul>${pendingList}</ul></div>` : ''}

  ${details}

  <p class="print-hint">💾 يمكنك اختيار «حفظ بصيغة PDF» من نافذة الطباعة للحصول على نسخة PDF.</p>
  <script>
    (function () {
      var shouldPrint = ${options.autoPrint ? 'true' : 'false'} || location.hash === '#print';
      if (!shouldPrint) return;
      var fired = false;
      function fire() {
        if (fired) return;
        fired = true;
        try { window.print(); } catch (error) { /* المتصفح قد يمنع الطباعة التلقائية */ }
      }
      // انتظر تحميل الخط والرسوم قبل فتح نافذة الطباعة حتى تُطبع بنفس خط الواجهة
      function whenReady(callback) {
        var done = false;
        var run = function () {
          if (done) return;
          done = true;
          setTimeout(callback, 60);
        };
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(run);
          // شبكة أمان إن تأخر تحميل الخط (وضع عدم الاتصال)
          setTimeout(run, 2500);
        } else {
          setTimeout(run, 300);
        }
      }
      window.addEventListener('load', function () { whenReady(fire); });
    })();
  </script>
</body>
</html>`;
}

