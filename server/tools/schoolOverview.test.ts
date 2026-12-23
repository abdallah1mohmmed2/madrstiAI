import assert from "node:assert/strict";
import { test } from "node:test";
import type { Firestore } from "firebase-admin/firestore";
import type { AuthContext } from "../auth.js";
import { getSchoolOverview, isSchoolOverviewRequest } from "./schoolOverview.js";

function fakeFirestore(studentCount: number, staffCount: number) {
  const makeQuery = (count: number) => ({
    where() { return this; },
    count() {
      return { get: async () => ({ data: () => ({ count }) }) };
    },
  });
  return {
    collection() {
      return {
        doc() {
          return {
            collection(name: string) {
              return makeQuery(name === "students" ? studentCount : staffCount);
            },
          };
        },
      };
    },
  } as unknown as Firestore;
}

const baseAuth: AuthContext = {
  uid: "test-user",
  email: "test@example.invalid",
  workspaceId: "ws_test-user",
  schoolName: "مدرسة الاختبار",
  role: "principal",
  assignedGrades: [],
  assignedSubjects: [],
  isOwner: true,
};

test("detects school overview and count questions", () => {
  assert.equal(isSchoolOverviewRequest("كم عدد الطلاب في المدرسة؟"), true);
  assert.equal(isSchoolOverviewRequest("أعطني ملخص المدرسة"), true);
  assert.equal(isSchoolOverviewRequest("اكتب لي خطاباً إدارياً"), false);
});

test("returns school-wide aggregate counts for principal", async () => {
  const result = await getSchoolOverview(baseAuth, fakeFirestore(120, 14));
  assert.equal(result.studentCount, 120);
  assert.equal(result.staffCount, 14);
  assert.equal(result.scope, "whole_school");
  assert.equal(result.source, "Madrste Firestore");
});

test("limits teacher count to assigned grades and hides staff directory count", async () => {
  const teacher: AuthContext = {
    ...baseAuth,
    role: "teacher",
    isOwner: false,
    assignedGrades: ["الصف السابع", "الصف الثامن"],
  };
  const result = await getSchoolOverview(teacher, fakeFirestore(24, 14));
  assert.equal(result.studentCount, 24);
  assert.equal(result.staffCount, null);
  assert.equal(result.scope, "assigned_grades");
  assert.deepEqual(result.assignedGrades, ["الصف السابع", "الصف الثامن"]);
});

test("does not query school records in development auth bypass mode", async () => {
  const development: AuthContext = { ...baseAuth, role: "development", isOwner: false };
  await assert.rejects(
    () => getSchoolOverview(development, fakeFirestore(0, 0)),
    /development bypass mode/,
  );
});
