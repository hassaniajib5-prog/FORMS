import { EmployeeForm, type FormValues } from '@/components/EmployeeForm';
import { getConfig, getEmployeeByToken } from '@/lib/storage';
import { normalizeEmployeeData } from '@/lib/fields';

export const dynamic = 'force-dynamic';

export default async function EmployeePage({ params }: { params: { token: string } }) {
  const [employee, config] = await Promise.all([getEmployeeByToken(params.token), getConfig()]);

  if (!employee) {
    return (
      <main className="flex min-h-screen items-center justify-center px-5">
        <div className="card w-full max-w-md p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-100 text-2xl font-extrabold text-red-600">
            !
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-slate-900">الرابط غير صالح</h1>
          <p className="mt-2 text-sm text-slate-600">
            قد يكون الرابط منتهي الصلاحية أو تم استبداله. يرجى التواصل مع المسؤول للحصول على رابط جديد.
          </p>
        </div>
      </main>
    );
  }

  const initialValues: FormValues = { ...normalizeEmployeeData(employee.data) };

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 md:px-8">
      <EmployeeForm
        initialValues={initialValues}
        token={employee.token}
        employeeName={employee.name}
        companyName={config.companyName}
        meta={{ submittedAt: employee.data?.submittedAt, updatedAt: employee.data?.updatedAt }}
      />
    </main>
  );
}

