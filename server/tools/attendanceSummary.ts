import type { Firestore } from "firebase-admin/firestore";
import type { AuthContext } from "../auth.js";
import { getSchoolFirestore } from "../auth.js";
import { readSchoolRecord } from "./recordReader.js";

export interface AttendanceSummary {
  date: string;
  present: number;
  absent: number;
  excused: number;
  late: number;
  totalMarked: number;
  submitted: boolean;
  scope: "whole_school" | "assigned_grades";
  assignedGrades?: string[];
  source: "Madrste Firestore";
}

export function isAttendanceDataRequest(message: string): boolean {
  const attendanceTerm = /حضور|غياب|غائب|غاب|متأخر/u.test(message);
  const dataIntent = /اليوم|أمس|امس|20\d{2}-\d{2}-\d{2}|عدد|كم|ملخص|تقرير|إحصائيات|احصائيات|اعرض|أعطني|من/u.test(message);
  return attendanceTerm && dataIntent;
}

function yemenDate(offsetDays = 0): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Aden",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const date = new Date(Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day) + offsetDays,
  ));
  return date.toISOString().slice(0, 10);
}

export function resolveAttendanceDate(message: string): string | null {
  const explicit = message.match(/20\d{2}-\d{2}-\d{2}/)?.[0];
  const candidate = explicit || (/أمس|امس/u.test(message) ? yemenDate(-1) : /اليوم/u.test(message) ? yemenDate(0) : null);
  if (!candidate) return null;
  const parsed = new Date(`${candidate}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== candidate
    ? null
    : candidate;
}

export function summarizeAttendance(
  records: Record<string, unknown>,
  allowedStudentIds?: ReadonlySet<string>,
) {
  const counts = { present: 0, absent: 0, excused: 0, late: 0 };
  for (const [studentId, rawCode] of Object.entries(records)) {
    if (allowedStudentIds && !allowedStudentIds.has(studentId)) continue;
    switch (rawCode) {
      case "P": counts.present += 1; break;
      case "A": counts.absent += 1; break;
      case "E": counts.excused += 1; break;
      case "L": counts.late += 1; break;
    }
  }
  return {
    ...counts,
    totalMarked: counts.present + counts.absent + counts.excused + counts.late,
  };
}

export async function getAttendanceSummary(
  auth: AuthContext,
  date: string,
  db: Firestore = getSchoolFirestore(),
): Promise<AttendanceSummary> {
  const allowedRoles = new Set(["principal", "supervisor", "secretary", "teacher"]);
  if (!allowedRoles.has(auth.role)) {
    throw new Error("The user's role cannot read attendance records.");
  }

  const raw = await readSchoolRecord(db, auth.workspaceId, "datedAttendance");
  const dated = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const dayRecords = dated[date] && typeof dated[date] === "object"
    ? dated[date] as Record<string, unknown>
    : {};

  let allowedStudentIds: Set<string> | undefined;
  if (auth.role === "teacher") {
    const grades = auth.assignedGrades.slice(0, 30);
    allowedStudentIds = new Set<string>();
    if (grades.length) {
      const students = await db.collection("workspaces").doc(auth.workspaceId)
        .collection("students")
        .where("data.grade", "in", grades)
        .select("data.grade")
        .get();
      for (const student of students.docs) allowedStudentIds.add(student.id);
    }
  }

  const counts = summarizeAttendance(dayRecords, allowedStudentIds);
  const submittedRaw = await readSchoolRecord(db, auth.workspaceId, "submittedAttendanceDates");
  const submittedMap = submittedRaw && typeof submittedRaw === "object"
    ? submittedRaw as Record<string, unknown>
    : {};

  return {
    date,
    ...counts,
    submitted: submittedMap[date] === true,
    scope: auth.role === "teacher" ? "assigned_grades" : "whole_school",
    ...(auth.role === "teacher" ? { assignedGrades: auth.assignedGrades } : {}),
    source: "Madrste Firestore",
  };
}
