import type { Firestore } from "firebase-admin/firestore";

export type SchoolRecordKey =
  | "datedAttendance"
  | "datedAttendanceNotes"
  | "submittedAttendanceDates";

interface ChunkManifest {
  chunked: true;
  format: "list" | "map";
  chunkCount: number;
  totalBytes?: number;
}

interface RecordShard {
  partIndex: number;
  items?: unknown[];
  entries?: Array<[string, unknown]>;
}

function isManifest(value: unknown): value is ChunkManifest {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<ChunkManifest>;
  return item.chunked === true &&
    (item.format === "list" || item.format === "map") &&
    Number.isInteger(item.chunkCount) &&
    Number(item.chunkCount) >= 0;
}

function decodeManifest(manifest: ChunkManifest, shards: RecordShard[]): unknown {
  const ordered = [...shards].sort((a, b) => a.partIndex - b.partIndex);
  if (manifest.format === "list") {
    return ordered.flatMap((shard) => Array.isArray(shard.items) ? shard.items : []);
  }
  const output: Record<string, unknown> = {};
  for (const shard of ordered) {
    for (const pair of shard.entries || []) {
      if (Array.isArray(pair) && pair.length === 2 && typeof pair[0] === "string") {
        output[pair[0]] = pair[1];
      }
    }
  }
  return output;
}

/**
 * Reads only a server-allowlisted record key, validates workspace ownership,
 * and rejects incomplete or unexpectedly huge shard manifests.
 */
export async function readSchoolRecord(
  db: Firestore,
  workspaceId: string,
  key: SchoolRecordKey,
): Promise<unknown | null> {
  const workspaceRef = db.collection("workspaces").doc(workspaceId);
  const [workspaceSnap, recordSnap] = await Promise.all([
    workspaceRef.get(),
    workspaceRef.collection("records").doc(key).get(),
  ]);
  if (!workspaceSnap.exists || !recordSnap.exists) return null;

  const ownerId = workspaceSnap.data()?.ownerId;
  const record = recordSnap.data() || {};
  if (typeof ownerId !== "string" || record.ownerId !== ownerId || record.kind !== key) {
    throw new Error("School record ownership validation failed.");
  }

  const payload = record.payload;
  if (!payload || typeof payload !== "object") return null;
  if (!isManifest(payload)) {
    const data = payload as { items?: unknown; data?: unknown };
    if (Array.isArray(data.items)) return data.items;
    if (data.data && typeof data.data === "object") return data.data;
    return null;
  }

  if (payload.chunkCount > 100) {
    throw new Error("School record exceeds the safe shard-read limit.");
  }
  if (payload.chunkCount === 0) return payload.format === "list" ? [] : {};

  const shardsRef = workspaceRef.collection("records").doc(key).collection("shards");
  let query = shardsRef.orderBy("partIndex").limit(10);
  const shards: RecordShard[] = [];

  while (shards.length < payload.chunkCount) {
    const page = await query.get();
    if (!page.docs.length) break;
    for (const doc of page.docs) {
      const shardDoc = doc.data();
      const shardPayload = shardDoc.payload || {};
      if (shardDoc.ownerId !== ownerId || shardDoc.kind !== key) {
        throw new Error("School record shard ownership validation failed.");
      }
      const partIndex = Number(shardDoc.partIndex);
      if (!Number.isInteger(partIndex) || partIndex < 0 || partIndex >= payload.chunkCount) {
        throw new Error("School record shard index is invalid.");
      }
      shards.push({
        partIndex,
        items: Array.isArray(shardPayload.items) ? shardPayload.items : undefined,
        entries: Array.isArray(shardPayload.entries) ? shardPayload.entries as Array<[string, unknown]> : undefined,
      });
    }
    if (page.docs.length < 10) break;
    query = shardsRef.orderBy("partIndex").startAfter(page.docs[page.docs.length - 1]!).limit(10);
  }

  const partIndexes = new Set(shards.map((shard) => shard.partIndex));
  if (shards.length !== payload.chunkCount || partIndexes.size !== payload.chunkCount) {
    throw new Error("School record is incomplete or contains duplicate shards; refusing a partial result.");
  }
  for (let index = 0; index < payload.chunkCount; index += 1) {
    if (!partIndexes.has(index)) {
      throw new Error("School record has a missing shard; refusing a partial result.");
    }
  }
  return decodeManifest(payload, shards);
}
