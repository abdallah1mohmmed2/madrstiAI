# دليل إعداد ونشر madrstiAI

## معلومات المشروع المضيف التي تم التحقق منها

- Firebase project ID: concrete-planet-2skhn
- Firestore database ID: ai-studio-93dfa155-9c5c-410d-b838-0df7f7aa4f19

هذه معرفات مشروع عامة وليست مفاتيح سرية. يجب أن يتصل الخادم بقاعدة البيانات المسماة نفسها، لا بقاعدة Firestore الافتراضية.

## قبل النشر

1. تأكد من أن حساب مزود النموذج على الخطة المجانية، ولا تربطه بالفوترة إذا كان المطلوب منع أي رسوم.
2. لا تستخدم مفاتيح API الخاصة بالواجهة الأمامية. أنشئ مفاتيح Groq/Gemini للخادم فقط.
3. أنشئ بيانات اعتماد Firebase Admin للخادم بصلاحيات قراءة محدودة قدر الإمكان.
4. لا تضع ملف service-account في Git ولا ترسله في المحادثات.
5. تحقق من أن استخدام Vercel Hobby مناسب لشروط الاستخدام. هذه الخطة مخصصة للاستخدام الشخصي وغير التجاري؛ لا تنشر نظاماً تجارياً عليها.

## متغيرات البيئة في Vercel

- FIREBASE_PROJECT_ID = concrete-planet-2skhn
- FIRESTORE_DATABASE_ID = ai-studio-93dfa155-9c5c-410d-b838-0df7f7aa4f19
- FIREBASE_SERVICE_ACCOUNT_JSON = JSON كامل لحساب الخدمة، سري.
- GROQ_API_KEY = مفتاح Groq، سري.
- GROQ_FREE_TIER_CONFIRMED = true فقط بعد التحقق من أن الحساب على الخطة المجانية وغير مفوتر.
- GROQ_MODEL = openai/gpt-oss-20b
- GEMINI_API_KEY = مفتاح Gemini احتياطي، سري واختياري.
- GEMINI_FREE_TIER_CONFIRMED = true فقط بعد التحقق من أهلية الخطة المجانية وعدم تفعيل الفوترة.
- GEMINI_MODEL = gemini-3.8-flash
- AI_PRIMARY_PROVIDER = groq
- AI_FALLBACK_PROVIDER = gemini
- AI_DEV_AUTH_BYPASS = false
- ALLOWED_ORIGINS = نطاق تطبيق Madrste الفعلي، دون نطاقات عشوائية.

مفاتيح GROQ_FREE_TIER_CONFIRMED وGEMINI_FREE_TIER_CONFIRMED هي حواجز إعداد صريحة، وليست وسيلة تقنية تستطيع التأكد من خطة الحساب. لا تفعّلها لحساب مربوط بالفوترة.

## النشر والتحقق

1. اربط مستودع abdallah1mohmmed2/madrstiAI بمشروع Vercel.
2. استخدم Node.js 24، ودع Vercel يكتشف Express من ملف server.ts.
3. أضف متغيرات البيئة في إعدادات المشروع، ولا تضفها إلى ملفات Git.
4. انشر الخدمة.
5. افتح /api/health وتحقق أن configuredProviders يعرض المزودين الذين تم تأكيد خطتهم فقط.
6. اختبر /api/chat من التطبيق بعد تسجيل الدخول، مع Firebase ID Token ومعرّف مساحة العمل.
7. لا تعتبر الخدمة جاهزة قبل اختبار عضو نشط، عضو موقوف، مستخدم من مدرسة أخرى، ومعلم مقيد بصفوفه.

## ربط Madrste

بعد نشر API، اضبط متغير البناء VITE_AI_API_URL في بيئة بناء تطبيق Madrste على عنوان خدمة Vercel، ثم أعد بناء التطبيق. لا تضع أي مفتاح نموذج في Madrste.

## ملاحظة عن المرحلة الحالية

لا يوجد نشر فعلي بعد. الأداة الأولى للقراءة تعرض إجماليات الطلاب والموظفين وفق الدور، والأداة الثانية تلخص الحضور لتاريخ محدد. بقية أدوات القراءة والكتابة والموافقات والذاكرة لم تكتمل.


## بديل مجاني يحتاج قراراً منفصلاً

إذا لم تكن شروط Vercel Hobby مناسبة، يمكن دراسة Cloudflare Workers Free مع Workers AI:
- خطة Workers Free تتضمن حتى 100,000 طلب يومياً وحد CPU قدره 10ms لكل استدعاء.
- Workers AI تتضمن 10,000 Neurons يومياً دون رسوم، وبعدها تفشل الطلبات على الخطة المجانية بدلاً من الاستمرار المدفوع.
- توثيق Workers AI يذكر عدم الاحتفاظ بمحتوى الطلب بعد إتمام الاستدلال القياسي وعدم استخدامه لتدريب النماذج.

هذا البديل يتطلب نقل واجهة الخادم من Express/Firebase Admin إلى Cloudflare Worker مع إعادة تنفيذ التحقق من Firebase وFirestore عبر واجهات REST؛ لم ننفذ هذا التحويل ولم نغيّر قرار الاستضافة بعد.
