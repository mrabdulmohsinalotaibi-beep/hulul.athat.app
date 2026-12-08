# حلول الذات
منصة عربية للمعرفة والدعم التقني التعليمي. نسخة البداية تحتوي ١٠٥ أدلة؛ قاعدة D1 هي مصدر المقالات المنشورة.

- البناء: `node scripts/build.mjs`. ملفات المقالات الأصلية مراجع بناء وترحيل واختبارات فقط، وليست ملفات عامة. يعرض الموقع المقالات المنشورة فقط ويطلب اتصالًا لقراءة الأدلة حتى لا تظهر نسخة قديمة لمقال موقوف.
- الاختبارات: Node.js 22+، ثم `npm install --no-save --no-package-lock playwright@1.51.1` و `npx playwright install chromium webkit`، ثم `node scripts/browser-test.mjs`. وللإدارة، شغّل `node --test scripts/site-settings.test.mjs scripts/cms-library.test.mjs scripts/hulul-admin/roles.test.mjs scripts/cms-integration.test.mjs`.
- الموقع: https://hulul.athat.app والإدارة: https://admin.hulul.athat.app/cms.
- الإدارة: ضع `ADMIN_EMAIL` (المالك)، و`ACCESS_ISSUER` (عنوان فريق Cloudflare Access الكامل)، و`ACCESS_AUD` (معرف تطبيق Access الإداري) ضمن روابط بيئة Worker. لا يُعتمد على البريد المرسل في ترويسات العميل. إضافة مدير في لوحة الصلاحيات لا ترسل دعوة ولا تغير قائمة Cloudflare Access. أضف بريده في قائمة الدخول بنفس التطبيق بصفة منفصلة بعد موافقة المالك ولا تفتح النطاق لعموم المستخدمين.
- قبل نشر الإصدار الإداري: طبّق فقط ملفات SQL الإضافية في `migrations/` على قاعدة `TRAFFIC` القائمة. لا تعِد تهيئة بيانات المقالات. ارفع `scripts/admin-worker.mjs` وملفاته المستوردة كـ Workers modules مع حفظ الربط الحالي. لا تضع مفاتيح الخدمات أو البريد الإداري في كود المشروع.
