import { createId } from "../../lib/ids";
import type { ChecklistRepository, MemberRepository, TripRepository } from "./types";
import type { SqlExecutor } from "./types";
import { NotFoundError, onlyDefined, stampNew, type Clock } from "./rows";
import {
  bit,
  checklistFrom,
  exec,
  first,
  memberFrom,
  rows,
  tripFrom,
  write,
} from "./sqliteRead";

const TRIP_SELECT = `id, name, destination, start_date, end_date, currency, status, invite_code, cover_emoji, budget_target_cents, created_at, updated_at, deleted_at, dirty`;
const MEMBER_SELECT = `id, trip_id, display_name, role, color_token, is_me, created_at, updated_at, deleted_at, dirty`;
const CHECK_SELECT = `id, trip_id, text, "group" AS "group", assignee_member_id, done, created_at, updated_at, deleted_at, dirty`;

export function sqliteTrips(db: SqlExecutor, clock: Clock): TripRepository {
  return {
    async insert(draft) {
      const now = clock();
      const row = { id: createId(), ...draft, budgetTargetCents: null, ...stampNew(now) };
      await exec(
        db,
        `INSERT INTO trips (id, name, destination, start_date, end_date, currency, status, invite_code, cover_emoji, created_at, updated_at, deleted_at, dirty)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NULL, 1)`,
        [
          row.id,
          row.name,
          row.destination,
          row.startDate,
          row.endDate,
          row.currency,
          row.status,
          row.inviteCode,
          row.coverEmoji,
          row.createdAt,
          row.updatedAt,
        ],
      );
      return row;
    },
    async get(id) {
      const row = await first(
        db,
        `SELECT ${TRIP_SELECT} FROM trips WHERE id = $1 AND deleted_at IS NULL`,
        [id],
      );
      return row ? tripFrom(row) : null;
    },
    async list() {
      const found = await rows(
        db,
        `SELECT ${TRIP_SELECT} FROM trips WHERE deleted_at IS NULL ORDER BY start_date, name`,
      );
      return found.map(tripFrom);
    },
    async update(id, patch) {
      const current = await this.get(id);
      if (!current) throw new NotFoundError("trip", id);
      const next = { ...current, ...onlyDefined(patch), updatedAt: clock(), dirty: true as const };
      await write(
        db,
        `UPDATE trips SET name = $1, destination = $2, start_date = $3, end_date = $4, currency = $5, status = $6, invite_code = $7, cover_emoji = $8, budget_target_cents = $9, updated_at = $10, dirty = 1
         WHERE id = $11 AND deleted_at IS NULL`,
        [
          next.name,
          next.destination,
          next.startDate,
          next.endDate,
          next.currency,
          next.status,
          next.inviteCode,
          next.coverEmoji,
          next.budgetTargetCents,
          next.updatedAt,
          id,
        ],
        "trip",
        id,
      );
      return next;
    },
    async remove(id) {
      const now = clock();
      await write(
        db,
        `UPDATE trips SET deleted_at = $1, updated_at = $1, dirty = 1 WHERE id = $2 AND deleted_at IS NULL`,
        [now, id],
        "trip",
        id,
      );
    },
  };
}

export function sqliteMembers(db: SqlExecutor, clock: Clock): MemberRepository {
  return {
    async insert(draft) {
      const row = { id: createId(), ...draft, ...stampNew(clock()) };
      await exec(
        db,
        `INSERT INTO members (id, trip_id, display_name, role, color_token, is_me, created_at, updated_at, deleted_at, dirty)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NULL, 1)`,
        [
          row.id,
          row.tripId,
          row.displayName,
          row.role,
          row.colorToken,
          bit(row.isMe),
          row.createdAt,
          row.updatedAt,
        ],
      );
      return row;
    },
    async listByTrip(tripId) {
      const found = await rows(
        db,
        `SELECT ${MEMBER_SELECT} FROM members WHERE trip_id = $1 AND deleted_at IS NULL ORDER BY display_name`,
        [tripId],
      );
      return found.map(memberFrom);
    },
    async update(id, patch) {
      const current = await first(
        db,
        `SELECT ${MEMBER_SELECT} FROM members WHERE id = $1 AND deleted_at IS NULL`,
        [id],
      );
      if (!current) throw new NotFoundError("member", id);
      const next = { ...memberFrom(current), ...onlyDefined(patch), updatedAt: clock(), dirty: true as const };
      await write(
        db,
        `UPDATE members SET display_name = $1, role = $2, color_token = $3, is_me = $4, updated_at = $5, dirty = 1
         WHERE id = $6 AND deleted_at IS NULL`,
        [next.displayName, next.role, next.colorToken, bit(next.isMe), next.updatedAt, id],
        "member",
        id,
      );
      return next;
    },
    async remove(id) {
      const now = clock();
      await write(
        db,
        `UPDATE members SET deleted_at = $1, updated_at = $1, dirty = 1 WHERE id = $2 AND deleted_at IS NULL`,
        [now, id],
        "member",
        id,
      );
    },
  };
}

export function sqliteChecklist(db: SqlExecutor, clock: Clock): ChecklistRepository {
  return {
    async insert(draft) {
      const row = { id: createId(), ...draft, ...stampNew(clock()) };
      await exec(
        db,
        `INSERT INTO checklist_items (id, trip_id, text, "group", assignee_member_id, done, created_at, updated_at, deleted_at, dirty)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NULL, 1)`,
        [
          row.id,
          row.tripId,
          row.text,
          row.group,
          row.assigneeMemberId,
          bit(row.done),
          row.createdAt,
          row.updatedAt,
        ],
      );
      return row;
    },
    async listByTrip(tripId) {
      const found = await rows(
        db,
        `SELECT ${CHECK_SELECT} FROM checklist_items WHERE trip_id = $1 AND deleted_at IS NULL ORDER BY "group", created_at`,
        [tripId],
      );
      return found.map(checklistFrom);
    },
    async update(id, patch) {
      const current = await first(
        db,
        `SELECT ${CHECK_SELECT} FROM checklist_items WHERE id = $1 AND deleted_at IS NULL`,
        [id],
      );
      if (!current) throw new NotFoundError("checklist item", id);
      const next = {
        ...checklistFrom(current),
        ...onlyDefined(patch),
        updatedAt: clock(),
        dirty: true as const,
      };
      await write(
        db,
        `UPDATE checklist_items SET text = $1, "group" = $2, assignee_member_id = $3, done = $4, updated_at = $5, dirty = 1
         WHERE id = $6 AND deleted_at IS NULL`,
        [next.text, next.group, next.assigneeMemberId, bit(next.done), next.updatedAt, id],
        "checklist item",
        id,
      );
      return next;
    },
    async remove(id) {
      const now = clock();
      await write(
        db,
        `UPDATE checklist_items SET deleted_at = $1, updated_at = $1, dirty = 1 WHERE id = $2 AND deleted_at IS NULL`,
        [now, id],
        "checklist item",
        id,
      );
    },
  };
}
