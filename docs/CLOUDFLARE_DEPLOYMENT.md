# Cloudflare Workers — إعداد ونشر آمن

## الوضع الحالي

أُضيف مدخل Cloudflare Workers في `worker.ts` وملف `wrangler.toml`. ما زال مدخل Express المحلي موجوداً للتطوير والرجوع. إضافة الكود والإعداد لا تعني أن الخدمة نُشرت أو أن حساب Cloudflare رُبط.

**لم يتم تسجيل الدخول إلى Cloudflare، ولم يتم نشر Worker، ولم تُنشأ أسرار على حسابك.** لا تُدخل بيانات طلاب حقيقية حتى تكتمل مراجعة الخصوصية والأمن.

## لماذا REST بدلاً من Firebase Admin SDK؟

يستخدم Worker واجهات Firebase Auth REST للتحقق من رمز المستخدم وقراءة `validSince` و`disabled`، ثم يرسل **Firebase ID Token نفسه** إلى Firestore REST عند قراءة بيانات المدرسة. لذلك تُطبّق Firestore Security Rules على كل قراءة، ولا يحتاج Cloudflare Worker إلى Service Account JSON أو مفتاح خاص أو دور IAM إضافي. لا يستخدم Worker صلاحيات Admin أو يتجاوز قواعد Firestore.

يُتحقق من:
- رمز Firebase ID عبر `accounts:lookup`.
- البريد الموثق والحساب غير المعطل.
- حد إلغاء الجلسة `validSince` مقارنةً بـ `auth_time`.
- مساحة العمل من قاعدة البيانات المسماة.
- ملكية المدرسة أو عضوية نشطة ودور مسجل على الخادم.
- ملكية سجلات الحضور والأجزاء (shards)، ورفض السجل الناقص أو المكرر.
- المعلم يرى فقط إحصاءات الصفوف المسندة إليه.
- كل طلب قراءة إلى Firestore مصادق برمز المستخدم؛ الرفض في قواعد Firestore يؤدي إلى رفض القراءة في Worker (fail closed).

ملاحظة: التحقق عبر REST يتطلب اختباراً فعلياً على مشروع Firebase الصحيح قبل الإنتاج، ولا يُعد بديلاً مثبتاً عن اختبار التكامل.

## المتطلبات السرية

اضبط الأسرار من جهاز موثوق عبر Wrangler، ولا ترسلها في الدردشة أو تضعها في Git:

```bash
npx wrangler login
npx wrangler secret put FIREBASE_WEB_API_KEY
npx wrangler secret put GROQ_API_KEY
npx wrangler secret put GEMINI_API_KEY
```

إذا لم تستخدم أحد مزودي النماذج، اترك مفتاحه غير مضبوط. لا تفعّل `GROQ_FREE_TIER_CONFIRMED` أو `GEMINI_FREE_TIER_CONFIRMED` إلا بعد التحقق بنفسك من أن الحساب مجاني وغير مرتبط بالفوترة. هذه أعلام تأكيد يدوية وليست فحصاً آلياً للخطة.

### Firebase

- `FIREBASE_PROJECT_ID` و`FIRESTORE_DATABASE_ID` معرفان في `wrangler.toml`.
- احصل على `FIREBASE_WEB_API_KEY` من إعدادات مشروع Firebase نفسه.
- لا يلزم إنشاء Service Account أو مفتاح JSON لنشر Cloudflare Worker؛ لا تضف `FIREBASE_SERVICE_ACCOUNT_JSON` إلى أسرار Worker.
- Firestore REST يستقبل Firebase ID Token للمستخدم، فتُطبّق قواعد Firestore المنشورة على المشروع.
- يجب التأكد أن قواعد Firestore المنشورة تطابق قواعد `Madrste/firestore.rules` وتسمح فقط بالأدوار والموارد المطلوبة. لا توسّع القواعد للسماح العام.
- `FIREBASE_WEB_API_KEY` يستخدمه Worker فقط للتحقق من الرمز عبر Firebase Auth `accounts:lookup`، وليس لتجاوز قواعد Firestore.
- Express المحلي ما زال يستخدم Firebase Admin، وقد يحتاج Service Account أو Application Default Credentials في بيئة التطوير فقط.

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

لن تعمل نقاط Firebase Auth/Firestore الحقيقية قبل ضبط `FIREBASE_WEB_API_KEY` ومفاتيح مزود النموذج في Worker. لا يحتاج Worker إلى بيانات اعتماد خدمة Firestore. لا تستخدم بيانات طلاب حقيقية في اختبارات التطوير؛ اختبر أولاً بحسابات ومدارس اصطناعية.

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
- لا توجد اختبارات تكامل فعلية مع Firebase/Cloudflare في هذه المرحلة. يلزم إثبات أن قواعد Firestore المنشورة تطابق المستودع واختبار owner/member/suspended/teacher باستخدام بيانات اصطناعية.
- لا يوجد نشر ولا ربط Madrste بعنوان Worker بعد.
