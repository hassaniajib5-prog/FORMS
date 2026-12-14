# نظام تجميع المعلومات الإدارية للموظفين

تطبيق ويب عربي (RTL) يجمع المعلومات الإدارية عن الموظفين عبر **رابط خاص لكل موظف**، ويمنح **لوحة تحكم للمدير** لتتبّع الملء وتصدير البيانات بصيغة **Excel** أو طباعتها/حفظها بصيغة **PDF**.

## المزايا

- 🔗 **رابط فريد لكل موظف** (`/employee/<رمز>`) لملء استمارته أو تعديلها لاحقاً.
- 🔐 **دخول محمي للمدير** (كلمة مرور + رابط سري) لا يكشف بيانات الموظفين لأي زائر.
- 📊 **لوحة تتبّع**: نسبة الملء لكل موظف، الحالة (مكتملة/ناقصة/في الانتظار)، بحث وتصفية.
- ⬇️ **تصدير Excel** بثلاث أوراق: البيانات، الإحصائيات، الروابط.
- 🖨 **طباعة / PDF**: تقرير منسق A4 (جدول إجمالي + بطاقة لكل موظف) يُحفظ PDF من نافذة الطباعة.
- 🗂 إدارة الموظفين: إضافة (عدة أسماء معاً)، تعديل الاسم، حذف، إعادة تعيين الاستمارة، إعادة توليد الرابط، نسخ الروابط.
- 💾 نسخة احتياطية: تصدير/استيراد ملف JSON.

## الحقول في الاستمارة

| المجموعة | الحقول |
|---|---|
| المعلومات الأساسية | الاسم الكامل، رقم التأجير، تاريخ الازدياد، الحالة العائلية، رقم البطاقة الوطنية |
| المعلومات المهنية | الدرجة، تاريخ الدرجة، الرتبة، تاريخ الرتبة |
| معلومات التفتيش | آخر نقطة تفتيش، اسم المفتش، تاريخ التفتيش |
| الشهادات | آخر شهادة محصل عليها، التخصص، المؤسسة المسلمة للشهادة، تاريخ الشهادة، المدينة |

لتعديل الحقول: `lib/fields.ts`.

## التشغيل محلياً

```bash
npm install
npm run dev
```

ثم افتح <http://localhost:3000>.

### بناء الإنتاج

```bash
npm run build
npm start
```

### اختبار سريع شامل (End-to-End)

بعد تشغيل الخادم، نفّذ الأمر التالي للتحقق من كل الواجهات (إنشاء موظف، حفظ استمارة، تصدير Excel، تقرير PDF، حذف):

```bash
node scripts/smoke.mjs http://localhost:3000 <ADMIN_TOKEN>
```

### الإعدادات (`.env.local`)

```env
ADMIN_PASSWORD=كلمة_المرور
ADMIN_TOKEN=الرابط_السري_الطويل

# اختياري: تخزين سحابي دائم (مطلوب على Vercel)
UPSTASH_REDIS_REST_URL=https://xxxx.upstash.io
UPSTASH_REDIS_REST_TOKEN=xxxx
```

- **الدخول العادي**: `/login` ثم إدخال كلمة المرور.
- **الرابط السري**: `/admin/<ADMIN_TOKEN>` — تمنح الوصول مباشرة لحاملها.

> ⚠️ غيّر `ADMIN_PASSWORD` و `ADMIN_TOKEN` قبل النشر.

## الواجهات البرمجية (APIs)

| المسار | الوصف |
|---|---|
| `GET /api/admin/overview?token=…` | بيانات لوحة التحكم الكاملة |
| `POST /api/admin/employees?token=…` | إضافة/تعديل/حذف/إعادة تعيين الموظفين |
| `GET /api/admin/export?token=…&format=excel` | تنزيل ملف Excel |
| `GET /api/admin/export?token=…&format=pdf` | تقرير HTML للطباعة/حفظ PDF |
| `GET /api/admin/export?token=…&format=print` | نفس التقرير مع فتح نافذة الطباعة |
| `POST /api/admin/restore?token=…` | استيراد نسخة احتياطية JSON |
| `GET/POST /api/employee/<الرمز>` | قراءة/حفظ استمارة الموظف |
| `GET /api/public/summary` | ملخص عام (بدون بيانات شخصية) |

## تخزين البيانات

يعمل التطبيق بوضعين حسب متغيرات البيئة:

| الوضع | الشرط | المكان |
|---|---|---|
| محلي | لا توجد متغيرات Upstash | ملف `data/employees.json` |
| سحابي دائم | `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` | قاعدة Redis (Upstash / Vercel KV) |

> 📌 على Vercel القرص مؤقت، لذا **يجب** ضبط متغيرات Upstash، وإلا ستضيع البيانات بين الطلبات.

## النشر على Vercel

1. ارفع المشروع إلى GitHub.
2. اذهب إلى [vercel.com/new](https://vercel.com/new) واستورد المستودع (إعدادات Next.js تُكتشف تلقائياً).
3. أنشئ قاعدة Upstash Redis مجانية:
   - [console.upstash.com](https://console.upstash.com/redis) → **Create Database** → اختر أقرب منطقة.
   - من تبويب **REST API** انسخ `UPSTASH_REDIS_REST_URL` و `UPSTASH_REDIS_REST_TOKEN`.
   - (أو من Vercel: تبويب **Storage** → **Upstash** → **Connect** فيُضافان تلقائياً.)
4. في Vercel: **Settings → Environment Variables** أضف:

   | المتغير | القيمة |
   |---|---|
   | `ADMIN_PASSWORD` | كلمة مرور المدير |
   | `ADMIN_TOKEN` | الرابط السري (32+ حرفاً) |
   | `UPSTASH_REDIS_REST_URL` | من لوحة Upstash |
   | `UPSTASH_REDIS_REST_TOKEN` | من لوحة Upstash |

5. **Deployments → Redeploy** ليعمل التغيير.

للتحقق بعد النشر:

```bash
node scripts/smoke.mjs https://<اسم-مشروعك>.vercel.app <ADMIN_TOKEN>
```
