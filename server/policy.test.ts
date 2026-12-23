import assert from "node:assert/strict";
import { test } from "node:test";
import { requiresApproval } from "./policy.js";

test("flags destructive, modifying, approval, and sending requests", () => {
  assert.equal(requiresApproval("احذف هذا السجل"), true);
  assert.equal(requiresApproval("أريد تعديل درجات الطالب"), true);
  assert.equal(requiresApproval("اعتمد نتيجة الاختبار"), true);
  assert.equal(requiresApproval("أرسل رسالة إلى أولياء الأمور"), true);
});

test("does not confuse read-only student records with a write request", () => {
  assert.equal(requiresApproval("اعرض سجل الطالب"), false);
  assert.equal(requiresApproval("كم عدد الطلاب؟"), false);
});
