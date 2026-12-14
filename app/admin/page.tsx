import AdminDashboard from '@/components/AdminDashboard';

export const dynamic = 'force-dynamic';

/** لوحة التحكم — تعتمد على جلسة المدير بعد تسجيل الدخول. */
export default function AdminPage() {
  return <AdminDashboard token="" />;
}
