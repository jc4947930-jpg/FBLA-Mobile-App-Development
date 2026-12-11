import { exec } from "../repositories/sqliteRead";
import type { SqlExecutor, SqlValue } from "../repositories/types";
import type { SyncRecord } from "./merge";

function str(data: Record<string, unknown>, key: string): string {
  const value = data[key];
  if (typeof value !== "string") throw new Error(key);
  return value;
}

function strOrNull(data: Record<string, unknown>, key: string): string | null {
  const value = data[key];
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") throw new Error(key);
  return value;
}

function int(data: Record<string, unknown>, key: string): number {
  const value = data[key];
  if (typeof value !== "number" || !Number.isSafeInteger(value)) throw new Error(key);
  return value;
}

function intOrNull(data: Record<string, unknown>, key: string): number | null {
  if (data[key] === null || data[key] === undefined) return null;
  return int(data, key);
}

function strList(data: Record<string, unknown>, key: string): string[] {
  const value = data[key];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) throw new Error(key);
  return value;
}

function doneBit(data: Record<string, unknown>): number {
  if (typeof data.done !== "boolean") throw new Error("done");
  return data.done ? 1 : 0;
}

function objects(data: Record<string, unknown>, key: string): Record<string, unknown>[] {
  const value = data[key];
  if (!Array.isArray(value)) throw new Error(key);
  return value.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error(key);
    return item as Record<string, unknown>;
  });
}

function instant(value: string): string {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) throw new Error("time");
  return new Date(parsed).toISOString();
}

function times(record: SyncRecord): { createdAt: string; updatedAt: string; deletedAt: string | null } {
  const updatedAt = instant(record.updatedAt);
  const createdRaw = record.data.createdAt;
  const createdAt = typeof createdRaw === "string" ? instant(createdRaw) : updatedAt;
  if (!record.deleted) return { createdAt, updatedAt, deletedAt: null };
  const deletedRaw = record.data.deletedAt;
  return { createdAt, updatedAt, deletedAt: typeof deletedRaw === "string" ? instant(deletedRaw) : updatedAt };
}

async function run(db: SqlExecutor, sql: string, params: SqlValue[]): Promise<void> {
  await exec(db, sql, params);
}

async function applyTrip(db: SqlExecutor, record: SyncRecord): Promise<void> {
  const { createdAt, updatedAt, deletedAt } = times(record);
  const data = record.data;
  await run(
    db,
    `INSERT INTO trips (
       id, name, destination, start_date, end_date, currency, status, invite_code, cover_emoji,
       budget_target_cents, created_at, updated_at, deleted_at, dirty
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 0)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name, destination = excluded.destination, start_date = excluded.start_date,
       end_date = excluded.end_date, currency = excluded.currency, status = excluded.status,
       invite_code = excluded.invite_code, cover_emoji = excluded.cover_emoji,
       budget_target_cents = excluded.budget_target_cents, updated_at = excluded.updated_at,
       deleted_at = excluded.deleted_at, dirty = 0`,
    [
      record.id,
      str(data, "name"),
      str(data, "destination"),
      str(data, "startDate"),
      str(data, "endDate"),
      str(data, "currency"),
      str(data, "status"),
      str(data, "inviteCode"),
      str(data, "coverEmoji"),
      intOrNull(data, "budgetTargetCents"),
      createdAt,
      updatedAt,
      deletedAt,
    ],
  );
}

async function applyMember(db: SqlExecutor, record: SyncRecord): Promise<void> {
  const { createdAt, updatedAt, deletedAt } = times(record);
  const data = record.data;
  // is_me stays as this phone saved it. The other phone's flag is not ours.
  await run(
    db,
    `INSERT INTO members (
       id, trip_id, display_name, role, color_token, is_me, created_at, updated_at, deleted_at, dirty
     ) VALUES ($1, $2, $3, $4, $5, 0, $6, $7, $8, 0)
     ON CONFLICT(id) DO UPDATE SET
       display_name = excluded.display_name, role = excluded.role, color_token = excluded.color_token,
       updated_at = excluded.updated_at, deleted_at = excluded.deleted_at, dirty = 0`,
    [
      record.id,
      str(data, "tripId"),
      str(data, "displayName"),
      str(data, "role"),
      str(data, "colorToken"),
      createdAt,
      updatedAt,
      deletedAt,
    ],
  );
}

async function applyActivity(db: SqlExecutor, record: SyncRecord): Promise<void> {
  const { createdAt, updatedAt, deletedAt } = times(record);
  const data = record.data;
  await run(
    db,
    `INSERT INTO activities (
       id, trip_id, day, start_time, end_time, title, location, notes, est_cost_cents, created_by,
       created_at, updated_at, deleted_at, dirty
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 0)
     ON CONFLICT(id) DO UPDATE SET
       day = excluded.day, start_time = excluded.start_time, end_time = excluded.end_time,
       title = excluded.title, location = excluded.location, notes = excluded.notes,
       est_cost_cents = excluded.est_cost_cents, created_by = excluded.created_by,
       updated_at = excluded.updated_at, deleted_at = excluded.deleted_at, dirty = 0`,
    [
      record.id,
      str(data, "tripId"),
      str(data, "day"),
      str(data, "startTime"),
      str(data, "endTime"),
      str(data, "title"),
      str(data, "location"),
      str(data, "notes"),
      intOrNull(data, "estCostCents"),
      str(data, "createdBy"),
      createdAt,
      updatedAt,
      deletedAt,
    ],
  );
  await run(db, `DELETE FROM activity_attendees WHERE activity_id = $1`, [record.id]);
  for (const memberId of strList(data, "attendeeIds")) {
    await run(
      db,
      `INSERT INTO activity_attendees (activity_id, member_id, created_at, updated_at, deleted_at, dirty)
       VALUES ($1, $2, $3, $3, NULL, 0)`,
      [record.id, memberId, updatedAt],
    );
  }
}

async function applyPoll(db: SqlExecutor, record: SyncRecord): Promise<void> {
  const { createdAt, updatedAt, deletedAt } = times(record);
  const data = record.data;
  await run(
    db,
    `INSERT INTO polls (id, trip_id, question, closes_at, created_by, created_at, updated_at, deleted_at, dirty)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0)
     ON CONFLICT(id) DO UPDATE SET
       question = excluded.question, closes_at = excluded.closes_at, created_by = excluded.created_by,
       updated_at = excluded.updated_at, deleted_at = excluded.deleted_at, dirty = 0`,
    [record.id, str(data, "tripId"), str(data, "question"), strOrNull(data, "closesAt"), str(data, "createdBy"), createdAt, updatedAt, deletedAt],
  );
  await run(db, `DELETE FROM poll_votes WHERE poll_id = $1`, [record.id]);
  await run(db, `DELETE FROM poll_options WHERE poll_id = $1`, [record.id]);
  for (const option of objects(data, "options")) {
    await run(
      db,
      `INSERT INTO poll_options (id, poll_id, label, activity_draft_json, created_at, updated_at, deleted_at, dirty)
       VALUES ($1, $2, $3, $4, $5, $5, NULL, 0)`,
      [str(option, "id"), record.id, str(option, "label"), strOrNull(option, "activityDraftJson"), updatedAt],
    );
  }
  for (const vote of objects(data, "votes")) {
    await run(
      db,
      `INSERT INTO poll_votes (poll_id, option_id, member_id, created_at, updated_at, deleted_at, dirty)
       VALUES ($1, $2, $3, $4, $4, NULL, 0)`,
      [record.id, str(vote, "optionId"), str(vote, "memberId"), updatedAt],
    );
  }
}

async function applyExpense(db: SqlExecutor, record: SyncRecord): Promise<void> {
  const { createdAt, updatedAt, deletedAt } = times(record);
  const data = record.data;
  await run(
    db,
    `INSERT INTO expenses (
       id, trip_id, title, amount_cents, currency, paid_by_member_id, expense_date, category, split_mode,
       created_at, updated_at, deleted_at, dirty
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 0)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title, amount_cents = excluded.amount_cents, currency = excluded.currency,
       paid_by_member_id = excluded.paid_by_member_id, expense_date = excluded.expense_date,
       category = excluded.category, split_mode = excluded.split_mode,
       updated_at = excluded.updated_at, deleted_at = excluded.deleted_at, dirty = 0`,
    [
      record.id,
      str(data, "tripId"),
      str(data, "title"),
      int(data, "amountCents"),
      str(data, "currency"),
      str(data, "paidByMemberId"),
      str(data, "expenseDate"),
      str(data, "category"),
      str(data, "splitMode"),
      createdAt,
      updatedAt,
      deletedAt,
    ],
  );
  await run(db, `DELETE FROM expense_shares WHERE expense_id = $1`, [record.id]);
  for (const share of objects(data, "shares")) {
    await run(
      db,
      `INSERT INTO expense_shares (expense_id, member_id, share_cents, created_at, updated_at, deleted_at, dirty)
       VALUES ($1, $2, $3, $4, $4, NULL, 0)`,
      [record.id, str(share, "memberId"), int(share, "shareCents"), updatedAt],
    );
  }
}

async function applySettlement(db: SqlExecutor, record: SyncRecord): Promise<void> {
  const { createdAt, updatedAt, deletedAt } = times(record);
  const data = record.data;
  await run(
    db,
    `INSERT INTO settlements (
       id, trip_id, from_member_id, to_member_id, amount_cents, settled_at, created_at, updated_at, deleted_at, dirty
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 0)
     ON CONFLICT(id) DO UPDATE SET
       from_member_id = excluded.from_member_id, to_member_id = excluded.to_member_id,
       amount_cents = excluded.amount_cents, settled_at = excluded.settled_at,
       updated_at = excluded.updated_at, deleted_at = excluded.deleted_at, dirty = 0`,
    [
      record.id,
      str(data, "tripId"),
      str(data, "fromMemberId"),
      str(data, "toMemberId"),
      int(data, "amountCents"),
      str(data, "settledAt"),
      createdAt,
      updatedAt,
      deletedAt,
    ],
  );
}

async function applyChecklist(db: SqlExecutor, record: SyncRecord): Promise<void> {
  const { createdAt, updatedAt, deletedAt } = times(record);
  const data = record.data;
  await run(
    db,
    `INSERT INTO checklist_items (
       id, trip_id, text, "group", assignee_member_id, done, created_at, updated_at, deleted_at, dirty
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 0)
     ON CONFLICT(id) DO UPDATE SET
       text = excluded.text, "group" = excluded."group", assignee_member_id = excluded.assignee_member_id,
       done = excluded.done, updated_at = excluded.updated_at, deleted_at = excluded.deleted_at, dirty = 0`,
    [
      record.id,
      str(data, "tripId"),
      str(data, "text"),
      str(data, "group"),
      strOrNull(data, "assigneeMemberId"),
      doneBit(data),
      createdAt,
      updatedAt,
      deletedAt,
    ],
  );
}

async function applyFeed(db: SqlExecutor, record: SyncRecord): Promise<void> {
  const { createdAt, updatedAt, deletedAt } = times(record);
  const data = record.data;
  await run(
    db,
    `INSERT INTO feed_posts (
       id, trip_id, author_member_id, kind, body, created_at, updated_at, deleted_at, dirty
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0)
     ON CONFLICT(id) DO UPDATE SET
       author_member_id = excluded.author_member_id, kind = excluded.kind, body = excluded.body,
       updated_at = excluded.updated_at, deleted_at = excluded.deleted_at, dirty = 0`,
    [record.id, str(data, "tripId"), str(data, "authorMemberId"), str(data, "kind"), str(data, "body"), createdAt, updatedAt, deletedAt],
  );
}

async function applyVault(db: SqlExecutor, record: SyncRecord): Promise<void> {
  const { createdAt, updatedAt, deletedAt } = times(record);
  const data = record.data;
  await run(
    db,
    `INSERT INTO vault_items (
       id, trip_id, label, body_encrypted, visibility, created_at, updated_at, deleted_at, dirty
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0)
     ON CONFLICT(id) DO UPDATE SET
       label = excluded.label, body_encrypted = excluded.body_encrypted, visibility = excluded.visibility,
       updated_at = excluded.updated_at, deleted_at = excluded.deleted_at, dirty = 0`,
    [
      record.id,
      str(data, "tripId"),
      str(data, "label"),
      str(data, "bodyEncrypted"),
      str(data, "visibility"),
      createdAt,
      updatedAt,
      deletedAt,
    ],
  );
}

export async function applyRecord(db: SqlExecutor, record: SyncRecord): Promise<void> {
  if (record.kind === "trip") return applyTrip(db, record);
  if (record.kind === "member") return applyMember(db, record);
  if (record.kind === "activity") return applyActivity(db, record);
  if (record.kind === "poll") return applyPoll(db, record);
  if (record.kind === "expense") return applyExpense(db, record);
  if (record.kind === "settlement") return applySettlement(db, record);
  if (record.kind === "checklist_item") return applyChecklist(db, record);
  if (record.kind === "feed_post") return applyFeed(db, record);
  if (record.kind === "vault_item") return applyVault(db, record);
  throw new Error(record.kind);
}

export async function markClean(db: SqlExecutor, record: SyncRecord): Promise<void> {
  const time = record.updatedAt;
  const id = record.id;
  if (record.kind === "trip") await run(db, `UPDATE trips SET dirty = 0 WHERE id = $1 AND updated_at <= $2`, [id, time]);
  if (record.kind === "member") await run(db, `UPDATE members SET dirty = 0 WHERE id = $1 AND updated_at <= $2`, [id, time]);
  if (record.kind === "activity") {
    await run(db, `UPDATE activities SET dirty = 0 WHERE id = $1 AND updated_at <= $2`, [id, time]);
    await run(db, `UPDATE activity_attendees SET dirty = 0 WHERE activity_id = $1 AND updated_at <= $2`, [id, time]);
  }
  if (record.kind === "poll") {
    await run(db, `UPDATE polls SET dirty = 0 WHERE id = $1 AND updated_at <= $2`, [id, time]);
    await run(db, `UPDATE poll_options SET dirty = 0 WHERE poll_id = $1 AND updated_at <= $2`, [id, time]);
    await run(db, `UPDATE poll_votes SET dirty = 0 WHERE poll_id = $1 AND updated_at <= $2`, [id, time]);
  }
  if (record.kind === "expense") {
    await run(db, `UPDATE expenses SET dirty = 0 WHERE id = $1 AND updated_at <= $2`, [id, time]);
    await run(db, `UPDATE expense_shares SET dirty = 0 WHERE expense_id = $1 AND updated_at <= $2`, [id, time]);
  }
  if (record.kind === "settlement") await run(db, `UPDATE settlements SET dirty = 0 WHERE id = $1 AND updated_at <= $2`, [id, time]);
  if (record.kind === "checklist_item") {
    await run(db, `UPDATE checklist_items SET dirty = 0 WHERE id = $1 AND updated_at <= $2`, [id, time]);
  }
  if (record.kind === "feed_post") await run(db, `UPDATE feed_posts SET dirty = 0 WHERE id = $1 AND updated_at <= $2`, [id, time]);
  if (record.kind === "vault_item") await run(db, `UPDATE vault_items SET dirty = 0 WHERE id = $1 AND updated_at <= $2`, [id, time]);
}

export async function writeCursor(db: SqlExecutor, cursor: string): Promise<void> {
  const now = new Date().toISOString();
  await run(
    db,
    `INSERT INTO sync_state (key, value, created_at, updated_at, deleted_at, dirty)
     VALUES ('last_pulled_at', $1, $2, $2, NULL, 0)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, dirty = 0`,
    [cursor, now],
  );
}
