const sensitivePatterns = [
  /\b(?:احذف|حذف|امسح|إزالة|ازالة)\b/u,
  /\b(?:عدّل|عدل|تعديل|غيّر|غير|تغيير)\b/u,
  /\b(?:اعتمد|اعتماد|رحّل|ترحيل|أقفل|اقفل)\b/u,
  /\b(?:سجّل|سجل|أضف|اضف|أنشئ|انشئ)\b.*(?:دفع|سداد|قبض|صرف|درجة|حضور|غياب|طالب|موظف)/u,
  /\b(?:أرسل|ارسل|إرسال|ارسال|بلّغ|بلغ)\b/u,
  /\b(?:ادفع|اصرف|اقبض|سدّد|سدد)\b/u,
];

export function requiresApproval(text: string): boolean {
  return sensitivePatterns.some((pattern) => pattern.test(text));
}

export function redactForLog(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[بريد محجوب]")
    .replace(/\b\d{5,}\b/g, "[رقم محجوب]")
    .slice(0, 160);
}
