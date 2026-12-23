const tokenBoundary = String.raw`(?:^|[\\s،,؛.!؟])`;
const endBoundary = String.raw`(?=$|[\\s،,؛.!؟])`;

const sensitivePatterns = [
  new RegExp(tokenBoundary + "(?:احذف|حذف|امسح|إزالة|ازالة)" + endBoundary, "u"),
  new RegExp(tokenBoundary + "(?:عدّل|عدل|تعديل|غيّر|غير|تغيير)" + endBoundary, "u"),
  new RegExp(tokenBoundary + "(?:اعتمد|اعتماد|رحّل|ترحيل|أقفل|اقفل)" + endBoundary, "u"),
  /(?:^|[\\s،,؛.!؟])(?:سجّل|أضف|اضف|أنشئ|انشئ)(?=$|[\\s،,؛.!؟]).{0,80}(?:دفع|سداد|قبض|صرف|درجة|حضور|غياب|طالب|موظف)/u,
  new RegExp(tokenBoundary + "(?:أرسل|ارسل|إرسال|ارسال|بلّغ|بلغ)" + endBoundary, "u"),
  new RegExp(tokenBoundary + "(?:ادفع|اصرف|اقبض|سدّد|سدد)" + endBoundary, "u"),
];

export function requiresApproval(text: string): boolean {
  return sensitivePatterns.some((pattern) => pattern.test(text));
}

export function redactForLog(text: string): string {
  return text
    .replace(/[\\w.+-]+@[\\w.-]+\\.[A-Za-z]{2,}/g, "[بريد محجوب]")
    .replace(/\\d{5,}/g, "[رقم محجوب]")
    .slice(0, 160);
}
