import AdminDashboard from '@/components/AdminDashboard';

export const dynamic = 'force-dynamic';

/**
 * لوحة التحكم عند الوصول عبر الرابط السري (/admin/<token>).
 * يُخزَّن الرمز في sessionStorage كي لا يظهر في روابط التصدير.
 * جلسة الكوكي (بعد تسجيل الدخول) تعمل بدونه عبر /admin.
 */
export default function AdminKeyPage({ params }: { params: { key: string } }) {
  return <AdminDashboard token={params.key ?? ''} />;
}
