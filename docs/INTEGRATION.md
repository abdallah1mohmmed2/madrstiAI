# عقد تكامل madrstiAI مع Madrste

## ما تم التحقق منه في Madrste

- التطبيق React + TypeScript + Vite.
- تسجيل الدخول عبر Firebase Authentication.
- يستخدم Firestore قاعدة بيانات مسماة عبر firestoreDatabaseId في إعداد Firebase.
- معرّف مساحة عمل المالك يتكون من ws_{uid}.
- عضوية المدرسة في workspaces/{workspaceId}/members/{uid}.
- وثائق المدرسة في workspaces/{workspaceId} وتحتوي ownerId وschoolName.
- سجل فهرس العضويات والدعوات في memberIndex.
- السجلات العامة في workspaces/{workspaceId}/records/{recordKey}.
- قد تكون السجلات مقسمة إلى shards تحت records/{recordKey}/shards/{shardId}.
- الطلاب والموظفون لهم مسارات مستقلة في students وstaff.
- العضوية تحمل role وstatus وassignedGrades وassignedSubjects.
- الأدوار الحالية: principal, supervisor, accountant, secretary, teacher.

هذه النقاط مستندة إلى src/core/cloudSync.ts وsrc/core/cloudRbac.ts وsrc/core/firebase.ts وfirestore.rules.

## ما تم تنفيذه في محرك الذكاء الاصطناعي

- server/auth.ts: التحقق من Firebase ID Token والبريد الموثق ومساحة العمل والمالك أو العضوية النشطة.
- server/providers.ts: Groq وGemini مع fallback، ومفتاح تفعيل صريح لكل مزود بعد التأكد من الخطة المجانية.
- server/agents.ts: تعريف 12 وكيلاً متخصصاً.
- server/index.ts: API يربط هوية المستخدم بالمدرسة ويمنع ادعاء قراءة بيانات غير متصلة.
- server/dev.ts وserver.ts: تشغيل محلي ومدخل Express للنشر على Vercel.
- server/providers.test.ts: اختبار fallback للمزودين.

## عقد العميل إلى API

يرسل تطبيق Madrste:
- Authorization: Bearer <Firebase ID Token>
- X-School-Workspace-Id: <active workspace id>
- جسم الطلب: message وhistory فقط.

لا يرسل العميل الدور أو الصفوف المسموحة باعتبارها مصدراً موثوقاً. يعيد الخادم تحميلها من Firestore في كل طلب.

## إعداد Firebase

يجب ضبط FIREBASE_PROJECT_ID وFIRESTORE_DATABASE_ID وFIREBASE_SERVICE_ACCOUNT_JSON. قيمة FIRESTORE_DATABASE_ID يجب أن تطابق firestoreDatabaseId في إعداد Firebase داخل Madrste. لا تستخدم قاعدة default بالخطأ.

## أدوات القراءة المنفذة

- get_school_overview: تقرأ أعداد الطلاب والموظفين فقط من مسارات الطلاب والموظفين. المعلم يرى عدد الطلاب في الصفوف المسندة إليه فقط، ولا يرى عدد الموظفين.
- get_attendance_summary: تقرأ سجلات حضور تاريخ محدد وتعيد أعداد الحاضر والغائب والمعذور والمتأخر وحالة الإرسال. المعلم مقيد بمعرفات طلاب صفوفه المسندة إليه.

الأداتان تعيدان إحصاءات مجمعة فقط، ولا ترسلان أسماء أو أرقام هواتف أو معرفات طلاب إلى النموذج.

## مصفوفة وصول أدوات القراءة — المطلوب تنفيذه

المفاتيح المرجعية موجودة في CLOUD_RECORD_LIST_KEYS وCLOUD_RECORD_MAP_KEYS في Madrste. يجب مطابقة سياسة Firestore الفعلية وتصفية الصفوف والمواد.

| المجال | مفاتيح مرجعية | ملاحظات أمان |
|---|---|---|
| الحضور | attendance, datedAttendance, datedAttendanceNotes, submittedAttendanceDates, periodAttendance | المعلم ضمن الصفوف المسندة فقط |
| الدرجات | gradebookRows, examPapers, questionBank, controlRows, examControl | المعلم ضمن المواد والصفوف المسندة؛ الكنترول أضيق |
| الطلاب | students, studentAcademicHistory, studentBehaviors | لا تعرض جميع الطلاب للمعلم |
| الموظفون | staff, staffLeaveRequests, staffEvalsHistory | بيانات الموارد البشرية حساسة |
| المالية | financeAccounts, staffFinancialLedger, staffPayrollSlips, communityProjects, communityDonors | المحاسب والمدير وفق سياسة الدور |
| المناهج | curriculumUnits, subjectBooks, gradeSubjectConfigs, subjects | قيد المادة والصف |
| التواصل | parentNotices | لا إرسال فعلي في أدوات القراءة |
| النقل | busRoutes | اعرض الحد الأدنى من بيانات الطلاب |
| الأرشيف | archiveDocs | تحقق من نوع المستند والصلاحية |
| الرقابة | forensicLogs, pendingApprovals | المدير أو المشرف المخول فقط |

## ترتيب بناء الأدوات

1. بناء محول قراءة Firestore يدعم الوثائق العادية وshards وفق دوال decodeChunkedRecord وisChunkedRecordManifest في Madrste.
2. بناء أدوات قراءة محدودة: ملخص المدرسة، تقرير الحضور، ملخص درجات الصف، جدول المعلم.
3. إضافة فلاتر الصفوف والمواد للمعلم على الخادم.
4. إضافة اختبارات لكل دور ولكل مفتاح.
5. بعد اجتيازها، إضافة أدوات المالية والموظفين والأرشيف بصلاحيات منفصلة.
6. بناء الموافقات وسجل التدقيق الدائم قبل أي أداة كتابة.

## محظورات

- لا تقرأ كل records ثم تعتمد على النموذج لإخفاء البيانات.
- لا تمرر جميع بيانات الطلاب إلى النموذج دفعة واحدة.
- لا تسمح للنموذج بتكوين مسارات Firestore.
- لا تعتبر memberIndex وحده دليلاً على عضوية نشطة؛ تحقق من وثيقة العضوية داخل workspace.
- لا تعتمد على بيانات الدور القادمة من المتصفح.
- لا تضف أي عملية كتابة قبل الموافقة والتدقيق واختبارات idempotency.
