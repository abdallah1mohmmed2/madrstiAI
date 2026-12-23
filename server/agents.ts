export type AgentId =
  | "director" | "administration" | "teacher" | "students"
  | "parents" | "finance" | "analytics";

export interface AgentDefinition {
  id: AgentId;
  name: string;
  description: string;
  keywords: string[];
}

export const agents: AgentDefinition[] = [
  { id: "director", name: "المدير الذكي", description: "نظرة شاملة ومتابعة مؤشرات المدرسة", keywords: ["مدير", "ملخص", "المدرسة", "مؤشرات"] },
  { id: "administration", name: "المساعد الإداري", description: "المعاملات والتنظيم الإداري", keywords: ["إدارة", "تعميم", "خطاب", "موظف"] },
  { id: "teacher", name: "مساعد المعلم", description: "التخطيط للدروس والواجبات والاختبارات", keywords: ["درس", "واجب", "اختبار", "شرح", "معلم"] },
  { id: "students", name: "شؤون الطلاب", description: "إرشاد ومتابعة شؤون الطلاب", keywords: ["طالب", "طلاب", "سلوك", "قيد"] },
  { id: "parents", name: "مساعد ولي الأمر", description: "صياغة تواصل واضح مع الأسرة", keywords: ["ولي الأمر", "أولياء", "أسرة", "رسالة"] },
  { id: "finance", name: "المحاسب الذكي", description: "تحليل مالي ومساعدة في إعداد التقارير", keywords: ["مالي", "رسوم", "سداد", "محاسبة", "مصروف"] },
  { id: "analytics", name: "محلل البيانات", description: "تحليل النتائج والاتجاهات", keywords: ["تحليل", "نتائج", "إحصاء", "نسبة"] },
];

export function selectAgent(message: string): AgentDefinition {
  const normalized = message.toLocaleLowerCase("ar");
  const ranked = agents.map(agent => ({
    agent,
    score: agent.keywords.reduce((sum, word) => sum + (normalized.includes(word) ? 1 : 0), 0),
  })).sort((a, b) => b.score - a.score);
  return ranked[0].score > 0 ? ranked[0].agent : agents[0];
}
