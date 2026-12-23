const sensitivePatterns = [
  /حذف|احذف|امسح/,
  /عدّل|تعديل|غيّر|غير/,
  /اعتماد|اعتمد|ترحيل/,
  /سجّل.*(دفع|سداد|قبض|صرف)/,
  /أرسل|ارسال|إرسال/,
  /غيّر.*درجة|تعديل.*درجة/,
];

export function requiresApproval(text: string): boolean {
  return sensitivePatterns.some(pattern => pattern.test(text));
}

export function redactForLog(text: string): string {
  return text.replace(/\b\d{8,}\b/g, "[رقم محجوب]").slice(0, 500);
}
