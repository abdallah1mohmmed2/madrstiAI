import type { NextFunction, Request, Response } from "express";
import { applicationDefault, cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

export type SchoolRole = "principal" | "supervisor" | "accountant" | "secretary" | "teacher";
export interface AuthContext {
  uid: string;
  email: string;
  workspaceId: string;
  schoolName: string;
  role: SchoolRole | "development";
  assignedGrades: string[];
  assignedSubjects: string[];
  isOwner: boolean;
}
declare global {
  namespace Express {
    interface Request { schoolAuth?: AuthContext }
  }
}

const validRoles = new Set<SchoolRole>(["principal", "supervisor", "accountant", "secretary", "teacher"]);
let firebaseApp: App | null = null;

function getFirebaseApp(): App {
  if (firebaseApp) return firebaseApp;
  if (getApps().length) {
    firebaseApp = getApps()[0]!;
    return firebaseApp;
  }
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (raw) {
    const serviceAccount = JSON.parse(raw) as {
      project_id?: string; client_email?: string; private_key?: string;
    };
    if (!serviceAccount.project_id || !serviceAccount.client_email || !serviceAccount.private_key) {
      throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is incomplete.");
    }
    const projectId = process.env.FIREBASE_PROJECT_ID || serviceAccount.project_id;
    if (projectId !== serviceAccount.project_id) {
      throw new Error("FIREBASE_PROJECT_ID does not match the service account project.");
    }
    firebaseApp = initializeApp({
      credential: cert({
        projectId: serviceAccount.project_id,
        clientEmail: serviceAccount.client_email,
        privateKey: serviceAccount.private_key.replace(/\\n/g, "\n"),
      }),
      projectId,
    });
  } else {
    firebaseApp = initializeApp({
      credential: applicationDefault(),
      projectId: process.env.FIREBASE_PROJECT_ID,
    });
  }
  return firebaseApp;
}

/** Always connect to Madrste's named Firestore database, never the default DB. */
export function getSchoolFirestore() {
  const databaseId = process.env.FIRESTORE_DATABASE_ID?.trim();
  if (!databaseId) {
    throw new Error("FIRESTORE_DATABASE_ID is required; the default Firestore database is not used.");
  }
  return getFirestore(getFirebaseApp(), databaseId);
}

function validWorkspaceId(value: string): boolean {
  return /^[a-zA-Z0-9_-]{3,128}$/.test(value);
}

function parseStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string")
    .map((item) => item.trim()).filter(Boolean).slice(0, 50);
}

export async function resolveSchoolAuth(
  token: string,
  workspaceId: string,
): Promise<AuthContext> {
  if (!validWorkspaceId(workspaceId)) throw new Error("Invalid workspace identifier.");
  const app = getFirebaseApp();
  const decoded = await getAuth(app).verifyIdToken(token, true);
  if (decoded.email_verified !== true || !decoded.email) {
    throw new Error("A verified school account is required.");
  }

  const db = getSchoolFirestore();
  const workspaceRef = db.collection("workspaces").doc(workspaceId);
  const workspaceSnap = await workspaceRef.get();
  if (!workspaceSnap.exists) throw new Error("School workspace was not found.");
  const workspace = workspaceSnap.data() || {};
  const ownerId = typeof workspace.ownerId === "string" ? workspace.ownerId : "";
  const isOwner = ownerId === decoded.uid;

  if (isOwner) {
    return {
      uid: decoded.uid,
      email: decoded.email,
      workspaceId,
      schoolName: typeof workspace.schoolName === "string" ? workspace.schoolName : "المدرسة",
      role: "principal",
      assignedGrades: [],
      assignedSubjects: [],
      isOwner: true,
    };
  }

  const memberSnap = await workspaceRef.collection("members").doc(decoded.uid).get();
  if (!memberSnap.exists) throw new Error("This user is not a member of the selected school.");
  const member = memberSnap.data() || {};
  if (member.status !== "active") throw new Error("This school membership is not active.");
  if (typeof member.role !== "string" || !validRoles.has(member.role as SchoolRole)) {
    throw new Error("The school role is invalid.");
  }

  return {
    uid: decoded.uid,
    email: decoded.email,
    workspaceId,
    schoolName: typeof workspace.schoolName === "string" ? workspace.schoolName : "المدرسة",
    role: member.role as SchoolRole,
    assignedGrades: parseStringArray(member.assignedGrades),
    assignedSubjects: parseStringArray(member.assignedSubjects),
    isOwner: false,
  };
}

export async function requireSchoolAuth(req: Request, res: Response, next: NextFunction) {
  const authorization = req.header("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  const workspaceId = req.header("x-school-workspace-id") || "";

  if (!token || !workspaceId) {
    if (process.env.NODE_ENV !== "production" && process.env.AI_DEV_AUTH_BYPASS === "true") {
      req.schoolAuth = {
        uid: "local-development",
        email: "developer@localhost",
        workspaceId: "local-development",
        schoolName: "بيئة تطوير محلية",
        role: "development",
        assignedGrades: [],
        assignedSubjects: [],
        isOwner: false,
      };
      return next();
    }
    return res.status(401).json({ error: "يلزم تسجيل الدخول واختيار المدرسة أولاً." });
  }

  try {
    req.schoolAuth = await resolveSchoolAuth(token, workspaceId);
    return next();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Authentication failed.";
    const status = /not a member|membership is not active|workspace was not found/i.test(message) ? 403 : 401;
    return res.status(status).json({ error: "تعذر التحقق من صلاحية الوصول إلى المدرسة." });
  }
}
