export type AgentId =
  | "director" | "administration" | "students" | "attendance"
  | "teacher" | "curriculum" | "exams" | "finance"
  | "hr" | "parents" | "services" | "analytics";

export interface AgentDefinition {
  id: AgentId;
  name: string;
  description: string;
  keywords: string[];
  capabilities: string[];
}

export const agents: AgentDefinition[] = [
  {
    id: "director", name: "المدير الذكي",
    description: "الصورة العامة للمدرسة ومؤشرات الأداء والمتابعة الإدارية.",
    keywords: ["ملخص المدرسة", "مؤشرات المدرسة", "أداء المدرسة", "لوحة المدير", "تقرير شامل"],
    capabilities: ["school_overview", "performance_summary", "management_brief"],
  },
  {
    id: "administration", name: "المساعد الإداري",
    description: "صياغة الخطابات والتعاميم وتنظيم المعاملات والمهام.",
    keywords: ["تعميم", "خطاب", "معاملة", "قرار إداري", "محضر", "إدارة"],
    capabilities: ["draft_official_letter", "draft_circular", "organize_tasks"],
  },
  {
    id: "students", name: "وكيل شؤون الطلاب",
    description: "ملفات الطلاب والقيد والسجل الأكاديمي والمتابعة.",
    keywords: ["طالب", "طلاب", "قيد", "نقل طالب", "ملف الطالب", "سجل أكاديمي"],
    capabilities: ["student_record", "enrollment_guidance", "student_followup"],
  },
  {
    id: "attendance", name: "وكيل الحضور والسلوك",
    description: "تحليل الغياب والتأخر والانضباط والسلوك.",
    keywords: ["غياب", "حضور", "تأخر", "انضباط", "سلوك", "متغيب"],
    capabilities: ["attendance_analysis", "behavior_summary", "absence_alerts"],
  },
  {
    id: "teacher", name: "مساعد المعلم",
    description: "تحضير الدروس والأنشطة والواجبات وأساليب التدريس.",
    keywords: ["درس", "تحضير", "واجب", "نشاط", "شرح", "خطة تدريس"],
    capabilities: ["lesson_plan", "homework_draft", "teaching_activity"],
  },
  {
    id: "curriculum", name: "وكيل المناهج والكتب",
    description: "متابعة تغطية المنهج والدروس والكتب والعهد.",
    keywords: ["منهج", "مقرر", "كتاب", "تغطية المنهج", "خطة المنهج", "عهدة كتاب"],
    capabilities: ["curriculum_progress", "book_inventory_summary", "curriculum_plan"],
  },
  {
    id: "exams", name: "وكيل الاختبارات والدرجات",
    description: "بناء الاختبارات وتحليل النتائج ومراجعة الدرجات.",
    keywords: ["اختبار", "امتحان", "درجة", "درجات", "نتيجة", "بنك الأسئلة", "كنترول"],
    capabilities: ["exam_draft", "grade_analysis", "assessment_review"],
  },
  {
    id: "finance", name: "المحاسب الذكي",
    description: "الرسوم والإيرادات والمصروفات والرواتب والتقارير المالية.",
    keywords: ["مالية", "رسوم", "سداد", "محاسبة", "مصروف", "إيراد", "راتب", "ذمم"],
    capabilities: ["fee_analysis", "financial_summary", "payroll_summary"],
  },
  {
    id: "hr", name: "وكيل الموارد البشرية",
    description: "ملفات الموظفين والإجازات والتكليفات والتقييمات.",
    keywords: ["موظف", "موظفين", "معلم", "إجازة", "تكليف", "تقييم الموظف", "موارد بشرية"],
    capabilities: ["staff_summary", "leave_guidance", "staff_evaluation_summary"],
  },
  {
    id: "parents", name: "وكيل التواصل الأسري",
    description: "صياغة رسائل أولياء الأمور ومتابعة التواصل الأسري.",
    keywords: ["ولي الأمر", "أولياء الأمور", "أسرة", "رسالة", "إشعار ولي الأمر", "تواصل أسري"],
    capabilities: ["parent_message_draft", "parent_notice_draft", "communication_summary"],
  },
  {
    id: "services", name: "وكيل الخدمات المدرسية",
    description: "النقل المدرسي وخطوط السير والأرشيف والخدمات.",
    keywords: ["حافلة", "باص", "نقل", "خط سير", "أرشيف", "مستند", "خدمات"],
    capabilities: ["transport_summary", "archive_search", "service_followup"],
  },
  {
    id: "analytics", name: "محلل البيانات والتنبؤ",
    description: "تحليل الاتجاهات والمؤشرات واكتشاف الحالات التي تستحق المتابعة.",
    keywords: ["تحليل", "إحصاء", "نسبة", "اتجاه", "توقع", "مقارنة", "مؤشر"],
    capabilities: ["trend_analysis", "cohort_comparison", "risk_indicator_review"],
  },
];

export function selectAgent(message: string): AgentDefinition {
  const normalized = message.toLocaleLowerCase("ar");
  const ranked = agents.map((agent, index) => ({
    agent,
    index,
    score: agent.keywords.reduce(
      (sum, keyword) => sum + (normalized.includes(keyword.toLocaleLowerCase("ar")) ? Math.max(1, keyword.length / 5) : 0),
      0,
    ),
  })).sort((a, b) => b.score - a.score || a.index - b.index);
  return ranked[0]!.score > 0 ? ranked[0]!.agent : agents[0]!;
}
