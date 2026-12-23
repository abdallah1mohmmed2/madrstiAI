import type { Firestore } from "firebase-admin/firestore";
import type { AuthContext } from "../auth.js";
import { getSchoolFirestore } from "../auth.js";

export interface SchoolOverview {
  schoolName: string;
  studentCount: number;
  staffCount: number | null;
  scope: "whole_school" | "assigned_grades";
  assignedGrades?: string[];
  source: "Madrste Firestore";
  generatedAt: string;
}

export function isSchoolOverviewRequest(message: string): boolean {
  return /عدد\s+(?:الطلاب|الطالبات|المعلمين|الموظفين)|كم\s+(?:طالب|طالبة|معلم|موظف)|ملخص\s+المدرسة|إحصائيات\s+المدرسة|احصائيات\s+المدرسة/u.test(message);
}

async function countCollection(query: FirebaseFirestore.Query): Promise<number> {
  const snapshot = await query.count().get();
  return snapshot.data().count;
}

/**
 * Returns aggregate counts only. No student or staff names, IDs, grades,
 * contact details, financial data, or record payloads are sent to the model.
 */
export async function getSchoolOverview(
  auth: AuthContext,
  db: Firestore = getSchoolFirestore(),
): Promise<SchoolOverview> {
  if (auth.role === "development") {
    throw new Error("Live school data is unavailable in development bypass mode.");
  }

  const workspace = db.collection("workspaces").doc(auth.workspaceId);
  const students = workspace.collection("students");

  let studentCount = 0;
  let staffCount: number | null = null;

  if (auth.role === "teacher") {
    const grades = auth.assignedGrades.slice(0, 30);
    if (grades.length) {
      studentCount = await countCollection(students.where("data.grade", "in", grades));
    }
  } else {
    studentCount = await countCollection(students);
    const staff = workspace.collection("staff");
    staffCount = await countCollection(staff);
  }

  return {
    schoolName: auth.schoolName,
    studentCount,
    staffCount,
    scope: auth.role === "teacher" ? "assigned_grades" : "whole_school",
    ...(auth.role === "teacher" ? { assignedGrades: auth.assignedGrades } : {}),
    source: "Madrste Firestore",
    generatedAt: new Date().toISOString(),
  };
}
