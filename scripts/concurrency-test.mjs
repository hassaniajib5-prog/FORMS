// اختبار الحفظ المتزامن: 6 موظفين يرسلون استماراتهم في نفس اللحظة.
import fs from 'fs';

const base = process.argv[2] || 'http://localhost:3212';
const tokens = fs.readFileSync('tokens.txt', 'utf8').split('\n').map((line) => line.trim()).filter(Boolean);

const payloadFor = (token) => ({
  fullName: `اسم ${token}`,
  hiringNumber: '1',
  dateOfBirth: '1990-01-01',
  maritalStatus: 'أعزب/عزباء',
  nationalId: 'N',
  grade: 'أولى',
  gradeDate: '2020-01-01',
  rank: 'مفتش',
  rankDate: '2021-01-01',
  lastCheckpoint: '1',
  inspectorName: 'اسم',
  inspectionDate: '2025-01-01',
  lastCertificate: 'الإجازة',
  specialization: 'تخصص',
  issuingInstitution: 'مؤسسة',
  certificateDate: '2019-01-01',
  certificateCity: `مدينة ${token}`,
});

const results = await Promise.all(
  tokens.map(async (token) => {
    const response = await fetch(`${base}/api/employee/${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payloadFor(token)),
    });
    return `${token}:${response.status}`;
  })
);

console.log('نتائج الإرسال المتزامن:', results.join(' '));

const store = JSON.parse(fs.readFileSync('data/employees.json', 'utf8'));
const saved = store.employees.filter((e) => e.data?.certificateCity?.startsWith('مدينة')).length;
console.log(`محفوظ فعلياً: ${saved} / ${tokens.length}`);
