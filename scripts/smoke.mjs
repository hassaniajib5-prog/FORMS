// سكربت اختبار سريع للواجهات البرمجية — التشغيل: node scripts/smoke.mjs [baseUrl] [adminToken]
// لا يحتاج أي حزم إضافية. يستخدم مهلة زمنية لكل طلب ويكشف سبب التعليق.

const base = process.argv[2] || 'http://localhost:3000';
const token = process.argv[3] || process.env.ADMIN_TOKEN || '';
const name = `موظف تجريبي ${Date.now()}`;
const timeout = 15000;

function check(condition, message) {
  if (!condition) {
    console.error(`✗ ${message}`);
    process.exitCode = 1;
  } else {
    console.log(`✓ ${message}`);
  }
}

async function req(path, init = {}) {
  const start = Date.now();
  const response = await fetch(`${base}${path}`, {
    ...init,
    signal: AbortSignal.timeout(timeout),
    headers: { ...(init.headers ?? {}), connection: 'close' },
  });
  const text = await response.text();
  console.log(`  → ${init.method ?? 'GET'} ${path.split('?')[0]} ${response.status} (${Date.now() - start}ms)`);
  return { status: response.status, ok: response.ok, text };
}

async function main() {
  const summary = await req('/api/public/summary');
  check(summary.ok, 'الملخص العام متاح');

  const forged = await req('/api/admin/overview', { headers: { cookie: 'admin_session=forged.value' } });
  check(forged.status === 401, 'لوحة التحكم ترفض الجلسة المزوّرة (401)');

  const overview = await req(`/api/admin/overview?token=${encodeURIComponent(token)}`);
  check(overview.ok, 'لوحة التحكم متاحة بالرابط السري');
  if (!overview.ok) return;

  const before = JSON.parse(overview.text).employees.length;

  const created = await req(`/api/admin/employees?token=${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'add', names: [name] }),
  });
  check(created.ok && created.status < 300, 'إنشاء موظف');
  const employee = created.ok ? JSON.parse(created.text).created?.[0] : null;
  if (!employee) return;
  console.log(`  رابط الموظف: ${employee.url}`);

  const form = await req(`/api/employee/${employee.token}`);
  check(form.ok, 'قراءة استمارة الموظف');

  const invalid = await req(`/api/employee/${employee.token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: '' }),
  });
  check(invalid.status === 422, 'رفض استمارة ناقصة (422)');

  const valid = await req(`/api/employee/${employee.token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: name,
      hiringNumber: '123456',
      dateOfBirth: '1990-01-15',
      maritalStatus: 'متزوج/متزوجة',
      nationalId: 'A123456',
      grade: 'الدرجة الأولى',
      gradeDate: '2022-03-01',
      rank: 'مفتش',
      rankDate: '2023-05-10',
      lastCheckpoint: 'نقطة الرباط',
      inspectorName: 'أحمد',
      inspectionDate: '2024-02-20',
      lastCertificate: 'الإجازة',
      specialization: 'التدقيق',
      issuingInstitution: 'الجامعة',
      certificateDate: '2012-06-30',
    }),
  });
  check(valid.ok, 'حفظ استمارة صالحة');

  const excel = await req(`/api/admin/export?token=${encodeURIComponent(token)}&format=excel`);
  check(excel.ok && excel.text.startsWith('PK'), 'تصدير Excel (ملف xlsx صالح)');

  const report = await req(`/api/admin/export?token=${encodeURIComponent(token)}&format=pdf`);
  check(report.ok && report.text.includes(name) && report.text.includes('@page'), 'تقرير الطباعة/PDF');

  const page = await req(`/employee/${employee.token}`);
  check(page.ok, 'صفحة الموظف تعمل');

  const removed = await req(`/api/admin/employees?token=${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'delete', id: employee.id }),
  });
  check(removed.ok, 'حذف الموظف التجريبي');

  const after = JSON.parse((await req(`/api/admin/overview?token=${encodeURIComponent(token)}`)).text);
  check(after.employees.length === before, 'عاد عدد الموظفين لما كان عليه');
}

main().catch((error) => {
  console.error(`✗ ${error.name}: ${error.message}`);
  process.exitCode = 1;
});
