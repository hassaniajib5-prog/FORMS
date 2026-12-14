import { getConfig } from '@/lib/storage';

/** إعدادات عامة يكفي معرفتها في صفحات الموظفين (دون أي بيانات حساسة). */
export async function GET() {
  const config = await getConfig();
  return Response.json({ companyName: config.companyName, adminName: config.adminName });
}
