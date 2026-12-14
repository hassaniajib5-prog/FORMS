/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // تجنّب إنشاء عمليات فرعية للترجمة/التحقق في البيئات المقيّدة
    cpus: 1,
    webpackBuildWorker: false,
  },
  typescript: {
    // التحقق من الأنواع يتم عبر: npm run typecheck
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
};

module.exports = nextConfig;
