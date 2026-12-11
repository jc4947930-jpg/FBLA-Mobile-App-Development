import { err, ok, type Result } from "../../lib/result";
import type { SqlExecutor } from "../repositories/types";
import { applyRecord, markClean, writeCursor } from "./apply";
import { compareUpdatedAt, kindRank, mergeRecords, type SyncRecord } from "./merge";
import { countPending, inviteCodeFor, readCursor, readDirty, readLocal } from "./read";
import type { SyncRemote } from "./remote";

export interface CycleResult {
  phase: "synced" | "offline";
  pending: number;
  wrote: boolean;
}

/** A row that cannot be stored is skipped. shortcut: the cursor still moves, so a bad payload is not retried. */
export async function applyRemote(db: SqlExecutor, remoteRows: SyncRecord[]): Promise<number> {
  const ordered = [...remoteRows].sort((a, b) => {
    const rank = kindRank(a.kind) - kindRank(b.kind);
    return rank !== 0 ? rank : compareUpdatedAt(a.updatedAt, b.updatedAt);
  });
  let wrote = 0;
  for (const remote of ordered) {
    try {
      const local = await readLocal(db, remote.kind, remote.id);
      const outcome = mergeRecords(local, remote);
      if (!outcome.writeLocal) continue;
      await applyRecord(db, outcome.winner);
      wrote += 1;
    } catch (error) {
      console.warn("Skipped a sync row", remote.kind, error instanceof Error ? error.message : "bad row");
    }
  }
  return wrote;
}

export async function runCycle(db: SqlExecutor, remote: SyncRemote): Promise<CycleResult> {
  let pending = 0;
  try {
    pending = await countPending(db);
    const user = await remote.ensureUser();
    if (!user.ok) return { phase: "offline", pending, wrote: false };
    const dirty = await readDirty(db);
    const tripIds = [...new Set(dirty.map((record) => record.tripId))];
    for (const tripId of tripIds) {
      const code = await inviteCodeFor(db, tripId);
      if (!code) continue;
      const registered = await remote.registerTrip(tripId, code);
      if (!registered.ok) return { phase: "offline", pending, wrote: false };
    }
    if (dirty.length > 0) {
      const pushed = await remote.push(dirty);
      if (!pushed.ok) return { phase: "offline", pending, wrote: false };
      for (const record of dirty) await markClean(db, record);
    }
    const cursor = await readCursor(db);
    const pulled = await remote.pullSince(cursor);
    if (!pulled.ok) return { phase: "offline", pending: await countPending(db), wrote: false };
    const wrote = await applyRemote(db, pulled.value);
    if (pulled.value.length > 0) {
      const newest = pulled.value.reduce(
        (best, record) => (compareUpdatedAt(record.updatedAt, best) > 0 ? record.updatedAt : best),
        pulled.value[0]?.updatedAt ?? cursor,
      );
      await writeCursor(db, newest);
    }
    return { phase: "synced", pending: await countPending(db), wrote: wrote > 0 };
  } catch {
    return { phase: "offline", pending, wrote: false };
  }
}

export async function importTrip(
  db: SqlExecutor,
  remote: SyncRemote,
  tripId: string,
): Promise<Result<void, string>> {
  try {
    const pulled = await remote.pullTrip(tripId);
    if (!pulled.ok) return pulled;
    if (!pulled.value.some((record) => record.kind === "trip" && !record.deleted)) {
      return err("That code is registered, but the trip has not uploaded yet. Ask the organizer to stay online and try again.");
    }
    await applyRemote(db, pulled.value);
    return ok(undefined);
  } catch {
    return err("Could not save the trip on this phone.");
  }
}
