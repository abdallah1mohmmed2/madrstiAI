import assert from "node:assert/strict";
import { test } from "node:test";
import { isAttendanceDataRequest, resolveAttendanceDate, summarizeAttendance } from "./attendanceSummary.js";

test("detects attendance data requests but not general teaching advice", () => {
  assert.equal(isAttendanceDataRequest("كم عدد الغائبين اليوم؟"), true);
  assert.equal(isAttendanceDataRequest("اعرض تقرير الحضور بتاريخ 2026-12-22"), true);
  assert.equal(isAttendanceDataRequest("كيف أحسن متابعة الحضور؟"), false);
});

test("resolves explicit ISO date and rejects invalid dates", () => {
  assert.equal(resolveAttendanceDate("غياب بتاريخ 2026-12-22"), "2026-12-22");
  assert.equal(resolveAttendanceDate("غياب بتاريخ 2026-02-31"), null);
  assert.equal(resolveAttendanceDate("ملخص الحضور"), null);
});

test("counts attendance codes without exposing student identifiers", () => {
  const result = summarizeAttendance({
    st1: "P", st2: "A", st3: "E", st4: "L", st5: "unknown",
  });
  assert.deepEqual(result, { present: 1, absent: 1, excused: 1, late: 1, totalMarked: 4 });
});

test("restricts teacher attendance counts to assigned student IDs", () => {
  const result = summarizeAttendance(
    { st1: "P", st2: "A", st3: "L" },
    new Set(["st1", "st3"]),
  );
  assert.deepEqual(result, { present: 1, absent: 0, excused: 0, late: 1, totalMarked: 2 });
});
