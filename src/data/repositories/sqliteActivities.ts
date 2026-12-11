import type { Activity } from "../../domain";
import { createId } from "../../lib/ids";
import { optionalCents } from "../../lib/money";
import { NotFoundError, onlyDefined, stampNew, unique, type Clock } from "./rows";
import {
  activityBaseFrom,
  exec,
  first,
  placeholders,
  rows,
  text,
  write,
} from "./sqliteRead";
import type { ActivityRepository, SqlExecutor } from "./types";

const SELECT = `id, trip_id, day, start_time, end_time, title, location, notes, est_cost_cents, created_by, created_at, updated_at, deleted_at, dirty`;

async function hydrate(
  db: SqlExecutor,
  bases: Array<Omit<Activity, "attendeeIds">>,
): Promise<Activity[]> {
  if (bases.length === 0) return [];
  const ids = bases.map((row) => row.id);
  const found = await rows(
    db,
    `SELECT activity_id, member_id FROM activity_attendees
     WHERE deleted_at IS NULL AND activity_id IN (${placeholders(1, ids.length)})`,
    ids,
  );
  const grouped = new Map<string, string[]>();
  for (const row of found) {
    const activityId = text(row, "activity_id");
    const list = grouped.get(activityId) ?? [];
    list.push(text(row, "member_id"));
    grouped.set(activityId, list);
  }
  return bases.map((row) => ({ ...row, attendeeIds: grouped.get(row.id) ?? [] }));
}

async function replaceAttendees(
  db: SqlExecutor,
  activityId: string,
  memberIds: string[],
  now: string,
): Promise<void> {
  await exec(
    db,
    `UPDATE activity_attendees SET deleted_at = $1, updated_at = $1, dirty = 1
     WHERE activity_id = $2 AND deleted_at IS NULL`,
    [now, activityId],
  );
  for (const memberId of unique(memberIds)) {
    await exec(
      db,
      `INSERT INTO activity_attendees (activity_id, member_id, created_at, updated_at, deleted_at, dirty)
       VALUES ($1, $2, $3, $4, NULL, 1)
       ON CONFLICT (activity_id, member_id) DO UPDATE SET
         updated_at = excluded.updated_at, deleted_at = NULL, dirty = 1`,
      [activityId, memberId, now, now],
    );
  }
}

export function sqliteActivities(db: SqlExecutor, clock: Clock): ActivityRepository {
  return {
    async insert(draft) {
      const now = clock();
      const estCostCents = optionalCents(draft.estCostCents, "estCostCents");
      const row = { id: createId(), ...draft, estCostCents, attendeeIds: unique(draft.attendeeIds), ...stampNew(now) };
      await exec(
        db,
        `INSERT INTO activities (
           id, trip_id, day, start_time, end_time, title, location, notes, est_cost_cents, created_by,
           created_at, updated_at, deleted_at, dirty
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NULL, 1)`,
        [
          row.id,
          row.tripId,
          row.day,
          row.startTime,
          row.endTime,
          row.title,
          row.location,
          row.notes,
          row.estCostCents,
          row.createdBy,
          row.createdAt,
          row.updatedAt,
        ],
      );
      await replaceAttendees(db, row.id, row.attendeeIds, now);
      return row;
    },
    async listByTrip(tripId) {
      const found = await rows(
        db,
        `SELECT ${SELECT} FROM activities WHERE trip_id = $1 AND deleted_at IS NULL ORDER BY day, start_time`,
        [tripId],
      );
      return hydrate(db, found.map(activityBaseFrom));
    },
    async update(id, patch) {
      const currentRow = await first(
        db,
        `SELECT ${SELECT} FROM activities WHERE id = $1 AND deleted_at IS NULL`,
        [id],
      );
      if (!currentRow) throw new NotFoundError("activity", id);
      const [current] = await hydrate(db, [activityBaseFrom(currentRow)]);
      if (!current) throw new NotFoundError("activity", id);
      const now = clock();
      const next: Activity = {
        ...current,
        ...onlyDefined(patch),
        estCostCents:
          patch.estCostCents === undefined
            ? current.estCostCents
            : optionalCents(patch.estCostCents, "estCostCents"),
        attendeeIds: patch.attendeeIds ? unique(patch.attendeeIds) : current.attendeeIds,
        updatedAt: now,
        dirty: true,
      };
      await write(
        db,
        `UPDATE activities SET day = $1, start_time = $2, end_time = $3, title = $4, location = $5, notes = $6,
           est_cost_cents = $7, created_by = $8, updated_at = $9, dirty = 1
         WHERE id = $10 AND deleted_at IS NULL`,
        [
          next.day,
          next.startTime,
          next.endTime,
          next.title,
          next.location,
          next.notes,
          next.estCostCents,
          next.createdBy,
          next.updatedAt,
          id,
        ],
        "activity",
        id,
      );
      if (patch.attendeeIds) await replaceAttendees(db, id, next.attendeeIds, now);
      return next;
    },
    async remove(id) {
      const now = clock();
      await write(
        db,
        `UPDATE activities SET deleted_at = $1, updated_at = $1, dirty = 1 WHERE id = $2 AND deleted_at IS NULL`,
        [now, id],
        "activity",
        id,
      );
      await replaceAttendees(db, id, [], now);
    },
  };
}
