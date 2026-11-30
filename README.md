# حلول الذات
موقع عربي مستقل يضم 19 دليلًا تقنيًا. الصور والمحتوى والأكواد محلية، بلا اعتماد على ووردبريس أثناء العرض.

- التشغيل: `node scripts/build.mjs` ثم خادم ملفات ثابتة.
- الاختبارات: `npm install --no-save playwright@1.51.1` ثم `npx playwright install chromium webkit` ثم `node scripts/browser-test.mjs`.
- النشر: `node scripts/build.mjs && node scripts/deploy.mjs` مع متغيري CLOUDFLARE_API_TOKEN وCLOUDFLARE_ACCOUNT_ID. سير GitHub Actions يفحص المتصفحات؛ Cloudflare Workers Builds متصل بالفرع main ويعيد البناء والنشر تلقائيًا بعد فحص المحتوى والمسارات. لا تحفظ المفتاح داخل المستودع.
- الإنتاج: https://hulul.athat.app
- الشعار: نسختا PNG مصغرتان من الصورة المرفقة؛ SVG تمثيل متجهي تقريبي.
