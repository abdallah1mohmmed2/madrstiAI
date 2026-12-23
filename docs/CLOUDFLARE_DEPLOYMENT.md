# Cloudflare Workers — إعداد ونشر آمن

## الوضع الحالي

أُضيف مدخل Cloudflare Workers في `worker.ts` وملف `wrangler.toml`. ما زال مدخل Express المحلي موجوداً للتطوير والرجوع. إضافة الكود والإعداد لا تعني أن الخدمة نُشرت أو أن حساب Cloudflare رُبط.

**لم يتم تسجيل الدخول إلى Cloudflare، ولم يتم نشر Worker، ولم تُنشأ أسرار على حسابك.** لا تُدخل بيانات طلاب حقيقية حتى تكتمل مراجعة الخصوصية والأمن.

## لماذا REST بدلاً من Firebase Admin SDK؟

يستخدم Worker واجهات Firebase Auth REST للتحقق من رمز المستخدم وقراءة `validSince` و`disabled`، ويستخدم Google OAuth بتوقيع Web Crypto للوصول إلى Firestore REST. هذا يتجنب الاعتماد على بيئة Node.js الكاملة أو افتراض توافق Firebase Admin SDK مع Workers.

يُتحقق من:
- رمز Firebase ID عبر `accounts:lookup`.
- البريد الموثق والحساب غير المعطل.
- حد إلغاء الجلسة `validSince` مقارنةً بـ `auth_time`.
- مساحة العمل من قاعدة البيانات المسماة.
- ملكية المدرسة أو عضوية نشطة ودور مسجل على الخادم.
- ملكية سجلات الحضور والأجزاء (shards)، ورفض السجل الناقص أو المكرر.
- المعلم يرى فقط إحصاءات الصفوف المسندة إليه.

ملاحظة: التحقق عبر REST يتطلب اختباراً فعلياً على مشروع Firebase الصحيح قبل الإنتاج، ولا يُعد بديلاً مثبتاً عن اختبار التكامل.

## المتطلبات السرية

اضبط الأسرار من جهاز موثوق عبر Wrangler، ولا ترسلها في الدردشة أو تضعها في Git:

```bash
npx wrangler login
npx wrangler secret put FIREBASE_WEB_API_KEY
npx wrangler secret put FIREBASE_SERVICE_ACCOUNT_JSON
npx wrangler secret put GROQ_API_KEY
npx wrangler secret put GEMINI_API_KEY
```

إذا لم تستخدم أحد مزودي النماذج، اترك مفتاحه غير مضبوط. لا تفعّل `GROQ_FREE_TIER_CONFIRMED` أو `GEMINI_FREE_TIER_CONFIRMED` إلا بعد التحقق بنفسك من أن الحساب مجاني وغير مرتبط بالفوترة. هذه أعلام تأكيد يدوية وليست فحصاً آلياً للخطة.

### Firebase

- `FIREBASE_PROJECT_ID` و`FIRESTORE_DATABASE_ID` معرفان في `wrangler.toml`.
- احصل على `FIREBASE_WEB_API_KEY` من إعدادات مشروع Firebase نفسه.
- أنشئ Service Account منفصلاً للخدمة، وامنحه أقل صلاحية قراءة لازمة؛ ابدأ بدور Firestore/Datastore Viewer فقط.
- لا تستخدم حساب مالك المشروع أو حساب خدمة بصلاحيات Editor/Owner.
- خزّن JSON الكامل لحساب الخدمة في السر `FIREBASE_SERVICE_ACCOUNT_JSON`.
- قيّد Web API Key بخدمات Firebase المطلوبة فقط حيثما تسمح إعدادات Google Cloud.

### النطاقات

أضف نطاق تطبيق Madrste الفعلي في متغير `ALLOWED_ORIGINS` في إعدادات Worker، مثال:
`https://school.example.com`
لا تستخدم wildcard في الإنتاج. يجب أن يتطابق النطاق حرفياً مع Origin الذي يرسله المتصفح.

## التحقق المحلي قبل النشر

```bash
npm install
npm run typecheck
npm test
npm run build
npm run build:worker
```

تشغيل Worker محلياً:
```bash
npx wrangler dev
```

لن تعمل نقاط Firestore/Auth الحقيقية محلياً قبل إعداد الأسرار في بيئة Wrangler المحلية، ولا ينبغي استخدام بيانات حقيقية في اختبارات التطوير.

## النشر (لا تنفذه قبل مراجعة الأمان)

بعد اجتياز الاختبارات ومراجعة الخصوصية وإعداد الأسرار والنطاق:
```bash
npm run deploy:worker
```

بعد النشر اختبر:
1. `GET /api/health` وتأكد أن أسماء المزودين المعروضة هي المزودون المضبوطون فقط.
2. مستخدم مالك مدرسة.
3. عضو نشط في المدرسة.
4. عضو موقوف أو غير عضو.
5. مستخدم من مدرسة أخرى يحاول استخدام workspace غير تابع له.
6. معلم لا يرى سوى صفوفه.
7. رمز منتهي أو ملغى وحساب معطل.
8. سجل حضور غير مكتمل أو shards مكررة.
9. Origin غير مسموح.
10. تجاوز الحصة المجانية للمزود، مع التأكد من أن التطبيق يعرض خطأ ولا يتحول إلى خطة مدفوعة.

## حدود الاستخدام ومحدد الطلبات

أُضيفت Cloudflare Rate Limiting bindings إلى Worker:
- لكل مستخدم داخل المدرسة: 20 طلب محادثة في 60 ثانية.
- لكل مدرسة: 300 طلب محادثة في 60 ثانية.
- إذا تعذر استدعاء الحماية، يرفض Worker الطلب (fail closed).
- مفاتيح العدّ مبنية على workspace + uid للمستخدم، وworkspace للمدرسة.

**تنبيه مهم:** هذه الحدود تقريبية وتُحسب بصورة مستقلة في كل موقع Cloudflare، وقد تسمح بتجاوزات قصيرة أثناء تزامن العدادات. هي طبقة تخفيف إساءة الاستخدام وليست عداداً محاسبياً دقيقاً أو حصة شهرية تعاقدية. يجب بناء نظام حصص/تكلفة دائم ودقيق لكل مدرسة قبل الفوترة أو تقديم باقات مدفوعة.

راجع [وثائق Rate Limiting الرسمية](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/).

## حدود التكلفة

Workers Free وWorkers AI free allocation لهما حدود استخدام يومية وقيود CPU؛ قد تتوقف الطلبات عند بلوغ الحصة. لا نعتبر المجاني غير محدود ولا نفعّل أي تجاوز مدفوع. مزودو النماذج الخارجيون لديهم حصص منفصلة وشروط أهلية مستقلة. راجع الأسعار والحدود الرسمية قبل الإطلاق:
- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/workers-ai/platform/pricing/
- https://developers.cloudflare.com/workers/wrangler/

## حدود التنفيذ الحالية

- تم إنشاء مدخل Worker ونقل مسارات health/agents/chat والقراءات الحالية.
- لا تزال أدوات الكتابة والموافقات وسجل التدقيق الدائم والذاكرة المدرسية غير منفذة.
- أضيفت محددات Cloudflare التقريبية لكل مستخدم ومدرسة، لكنها ليست نظام حصص دقيقاً أو محاسبياً. يلزم بناء نظام حصص دائم لكل مدرسة قبل البيع على أساس الاستهلاك.
- لا توجد اختبارات تكامل فعلية مع Firebase/Cloudflare في هذه المرحلة.
- لا يوجد نشر ولا ربط Madrste بعنوان Worker بعد.
