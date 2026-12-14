import type { NextRequest } from 'next/server';
import { getEmployeeByToken, updateEmployeeData } from '@/lib/storage';
import { validateEmployeeData } from '@/lib/validation';

/** جلب استمارة الموظف عبر رمزه (لعرض بياناته السابقة أثناء التعديل). */
export async function GET(request: NextRequest, { params }: { params: { token: string } }) {
  const employee = await getEmployeeByToken(params.token);

  if (!employee) return Response.json({ error: 'الرابط غير صالح' }, { status: 404 });

  return Response.json({
    name: employee.name,
    data: employee.data ?? null,
  });
}

/** حفظ الاستمارة. */
export async function POST(request: NextRequest, { params }: { params: { token: string } }) {
  const employee = await getEmployeeByToken(params.token);
  if (!employee) return Response.json({ error: 'الرابط غير صالح' }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'طلب غير صالح' }, { status: 400 });
  }

  const { data, errors, valid } = validateEmployeeData(body);
  if (!valid) {
    return Response.json({ error: 'تحقق من الحقول المطلوبة', errors }, { status: 422 });
  }

  const updated = await updateEmployeeData(params.token, data);
  if (!updated) return Response.json({ error: 'الرابط غير صالح' }, { status: 404 });

  return Response.json({ ok: true, data: updated.data });
}
