import type { SqlExecutor } from "../repositories/types";
import {
  activityBaseFrom,
  expenseBaseFrom,
  feedFrom,
  first,
  memberFrom,
  placeholders,
  pollBaseFrom,
  rows,
  text,
  textOrNull,
  tripFrom,
  vaultFrom,
  checklistFrom,
  integer,
  optionFrom,
  shareFrom,
  syncFrom,
  voteFrom,
} from "../repositories/sqliteRead";
import { compareUpdatedAt, type SyncRecord } from "./merge";

const TRIP = `id, name, destination, start_date, end_date, currency, status, invite_code, cover_emoji, budget_target_cents, created_at, updated_at, deleted_at, dirty`;
const MEMBER = `id, trip_id, display_name, role, color_token, is_me, created_at, updated_at, deleted_at, dirty`;
const ACTIVITY = `id, trip_id, day, start_time, end_time, title, location, notes, est_cost_cents, created_by, created_at, updated_at, deleted_at, dirty`;
const POLL = `id, trip_id, question, closes_at, created_by, created_at, updated_at, deleted_at, dirty`;
const OPTION = `id, poll_id, label, activity_draft_json, created_at, updated_at, deleted_at, dirty`;
const VOTE = `poll_id, option_id, member_id, created_at, updated_at, deleted_at, dirty`;
const EXPENSE = `id, trip_id, title, amount_cents, currency, paid_by_member_id, expense_date, category, split_mode, created_at, updated_at, deleted_at, dirty`;
const SHARE = `expense_id, member_id, share_cents, created_at, updated_at, deleted_at, dirty`;
const SETTLEMENT = `id, trip_id, from_member_id, to_member_id, amount_cents, settled_at, created_at, updated_at, deleted_at, dirty`;
const CHECK = `id, trip_id, text, "group" AS "group", assignee_member_id, done, created_at, updated_at, deleted_at, dirty`;
const FEED = `id, trip_id, author_member_id, kind, body, created_at, updated_at, deleted_at, dirty`;
const VAULT = `id, trip_id, label, body_encrypted, visibility, created_at, updated_at, deleted_at, dirty`;

function maxTime(times: string[]): string {
  return times.reduce((best, time) => (compareUpdatedAt(time, best) > 0 ? time : best));
}

function record(
  id: string,
  tripId: string,
  kind: string,
  updatedAt: string,
  deletedAt: string | null,
  data: Record<string, unknown>,
): SyncRecord {
  return { id, tripId, kind, updatedAt, deleted: deletedAt !== null, data: { ...data, deletedAt } };
}

async function tripRecords(db: SqlExecutor, id: string | null): Promise<SyncRecord[]> {
  const where = id ? "id = $1" : "dirty = 1";
  const found = await rows(db, `SELECT ${TRIP} FROM trips WHERE ${where}`, id ? [id] : []);
  return found.map((row) => {
    const trip = tripFrom(row);
    return record(trip.id, trip.id, "trip", trip.updatedAt, trip.deletedAt, {
      name: trip.name,
      destination: trip.destination,
      startDate: trip.startDate,
      endDate: trip.endDate,
      currency: trip.currency,
      status: trip.status,
      inviteCode: trip.inviteCode,
      coverEmoji: trip.coverEmoji,
      budgetTargetCents: trip.budgetTargetCents,
      createdAt: trip.createdAt,
    });
  });
}

async function memberRecords(db: SqlExecutor, id: string | null): Promise<SyncRecord[]> {
  const where = id ? "id = $1" : "dirty = 1";
  const found = await rows(db, `SELECT ${MEMBER} FROM members WHERE ${where}`, id ? [id] : []);
  return found.map((row) => {
    const member = memberFrom(row);
    return record(member.id, member.tripId, "member", member.updatedAt, member.deletedAt, {
      tripId: member.tripId,
      displayName: member.displayName,
      role: member.role,
      colorToken: member.colorToken,
      createdAt: member.createdAt,
    });
  });
}

async function activityRecords(db: SqlExecutor, id: string | null): Promise<SyncRecord[]> {
  const where = id
    ? "id = $1"
    : "dirty = 1 OR id IN (SELECT activity_id FROM activity_attendees WHERE dirty = 1)";
  const found = await rows(db, `SELECT ${ACTIVITY} FROM activities WHERE ${where}`, id ? [id] : []);
  if (found.length === 0) return [];
  const ids = found.map((row) => text(row, "id"));
  const attendees = await rows(
    db,
    `SELECT activity_id, member_id, updated_at, deleted_at FROM activity_attendees WHERE activity_id IN (${placeholders(1, ids.length)})`,
    ids,
  );
  const grouped = new Map<string, { ids: string[]; times: string[] }>();
  for (const row of attendees) {
    const activityId = text(row, "activity_id");
    const bucket = grouped.get(activityId) ?? { ids: [], times: [] };
    bucket.times.push(text(row, "updated_at"));
    if (textOrNull(row, "deleted_at") === null) bucket.ids.push(text(row, "member_id"));
    grouped.set(activityId, bucket);
  }
  return found.map((row) => {
    const activity = activityBaseFrom(row);
    const extra = grouped.get(activity.id);
    return record(
      activity.id,
      activity.tripId,
      "activity",
      maxTime([activity.updatedAt, ...(extra?.times ?? [])]),
      activity.deletedAt,
      {
        tripId: activity.tripId,
        day: activity.day,
        startTime: activity.startTime,
        endTime: activity.endTime,
        title: activity.title,
        location: activity.location,
        notes: activity.notes,
        estCostCents: activity.estCostCents,
        createdBy: activity.createdBy,
        attendeeIds: extra?.ids ?? [],
        createdAt: activity.createdAt,
      },
    );
  });
}

async function pollRecords(db: SqlExecutor, id: string | null): Promise<SyncRecord[]> {
  const where = id
    ? "id = $1"
    : `dirty = 1 OR id IN (SELECT poll_id FROM poll_options WHERE dirty = 1)
       OR id IN (SELECT poll_id FROM poll_votes WHERE dirty = 1)`;
  const found = await rows(db, `SELECT ${POLL} FROM polls WHERE ${where}`, id ? [id] : []);
  if (found.length === 0) return [];
  const ids = found.map((row) => text(row, "id"));
  const clause = placeholders(1, ids.length);
  const [optionRows, voteRows] = await Promise.all([
    rows(db, `SELECT ${OPTION} FROM poll_options WHERE poll_id IN (${clause})`, ids),
    rows(db, `SELECT ${VOTE} FROM poll_votes WHERE poll_id IN (${clause})`, ids),
  ]);
  return found.map((row) => {
    const poll = pollBaseFrom(row);
    const options = optionRows.filter((item) => text(item, "poll_id") === poll.id);
    const votes = voteRows.filter((item) => text(item, "poll_id") === poll.id);
    const times = [poll.updatedAt, ...options.map((item) => text(item, "updated_at")), ...votes.map((item) => text(item, "updated_at"))];
    return record(poll.id, poll.tripId, "poll", maxTime(times), poll.deletedAt, {
      tripId: poll.tripId,
      question: poll.question,
      closesAt: poll.closesAt,
      createdBy: poll.createdBy,
      createdAt: poll.createdAt,
      options: options.filter((item) => textOrNull(item, "deleted_at") === null).map((item) => {
        const option = optionFrom(item);
        return { id: option.id, label: option.label, activityDraftJson: option.activityDraftJson };
      }),
      votes: votes.filter((item) => textOrNull(item, "deleted_at") === null).map((item) => {
        const vote = voteFrom(item);
        return { optionId: vote.optionId, memberId: vote.memberId };
      }),
    });
  });
}

async function expenseRecords(db: SqlExecutor, id: string | null): Promise<SyncRecord[]> {
  const where = id
    ? "id = $1"
    : "dirty = 1 OR id IN (SELECT expense_id FROM expense_shares WHERE dirty = 1)";
  const found = await rows(db, `SELECT ${EXPENSE} FROM expenses WHERE ${where}`, id ? [id] : []);
  if (found.length === 0) return [];
  const ids = found.map((row) => text(row, "id"));
  const shareRows = await rows(
    db,
    `SELECT ${SHARE} FROM expense_shares WHERE expense_id IN (${placeholders(1, ids.length)})`,
    ids,
  );
  return found.map((row) => {
    const expense = expenseBaseFrom(row);
    const shares = shareRows.filter((item) => text(item, "expense_id") === expense.id);
    return record(
      expense.id,
      expense.tripId,
      "expense",
      maxTime([expense.updatedAt, ...shares.map((item) => text(item, "updated_at"))]),
      expense.deletedAt,
      {
        tripId: expense.tripId,
        title: expense.title,
        amountCents: expense.amountCents,
        currency: expense.currency,
        paidByMemberId: expense.paidByMemberId,
        expenseDate: expense.expenseDate,
        category: expense.category,
        splitMode: expense.splitMode,
        createdAt: expense.createdAt,
        shares: shares.filter((item) => textOrNull(item, "deleted_at") === null).map((item) => {
          const share = shareFrom(item);
          return { memberId: share.memberId, shareCents: share.shareCents };
        }),
      },
    );
  });
}

function settlementRecord(row: Record<string, unknown>): SyncRecord {
  const item = {
    id: text(row, "id"),
    tripId: text(row, "trip_id"),
    fromMemberId: text(row, "from_member_id"),
    toMemberId: text(row, "to_member_id"),
    amountCents: integer(row, "amount_cents"),
    settledAt: text(row, "settled_at"),
    ...syncFrom(row),
  };
  return record(item.id, item.tripId, "settlement", item.updatedAt, item.deletedAt, {
    tripId: item.tripId,
    fromMemberId: item.fromMemberId,
    toMemberId: item.toMemberId,
    amountCents: item.amountCents,
    settledAt: item.settledAt,
    createdAt: item.createdAt,
  });
}

async function plain(
  db: SqlExecutor,
  table: string,
  columns: string,
  id: string | null,
  map: (row: Record<string, unknown>) => SyncRecord,
): Promise<SyncRecord[]> {
  const where = id ? "id = $1" : "dirty = 1";
  const found = await rows(db, `SELECT ${columns} FROM ${table} WHERE ${where}`, id ? [id] : []);
  return found.map(map);
}

async function byKind(db: SqlExecutor, kind: string, id: string | null): Promise<SyncRecord[]> {
  if (kind === "trip") return tripRecords(db, id);
  if (kind === "member") return memberRecords(db, id);
  if (kind === "activity") return activityRecords(db, id);
  if (kind === "poll") return pollRecords(db, id);
  if (kind === "expense") return expenseRecords(db, id);
  if (kind === "settlement") {
    return plain(db, "settlements", SETTLEMENT, id, settlementRecord);
  }
  if (kind === "checklist_item") {
    return plain(db, "checklist_items", CHECK, id, (row) => {
      const item = checklistFrom(row);
      return record(item.id, item.tripId, "checklist_item", item.updatedAt, item.deletedAt, {
        tripId: item.tripId,
        text: item.text,
        group: item.group,
        assigneeMemberId: item.assigneeMemberId,
        done: item.done,
        createdAt: item.createdAt,
      });
    });
  }
  if (kind === "feed_post") {
    return plain(db, "feed_posts", FEED, id, (row) => {
      const item = feedFrom(row);
      return record(item.id, item.tripId, "feed_post", item.updatedAt, item.deletedAt, {
        tripId: item.tripId,
        authorMemberId: item.authorMemberId,
        kind: item.kind,
        body: item.body,
        createdAt: item.createdAt,
      });
    });
  }
  if (kind === "vault_item") {
    return plain(db, "vault_items", VAULT, id, (row) => {
      const item = vaultFrom(row);
      return record(item.id, item.tripId, "vault_item", item.updatedAt, item.deletedAt, {
        tripId: item.tripId,
        label: item.label,
        bodyEncrypted: item.bodyEncrypted,
        visibility: item.visibility,
        createdAt: item.createdAt,
      });
    });
  }
  return [];
}

const KINDS = [
  "trip",
  "member",
  "activity",
  "poll",
  "expense",
  "settlement",
  "checklist_item",
  "feed_post",
  "vault_item",
];

export async function readDirty(db: SqlExecutor): Promise<SyncRecord[]> {
  const batches = await Promise.all(KINDS.map((kind) => byKind(db, kind, null)));
  return batches.flat();
}

export async function readLocal(db: SqlExecutor, kind: string, id: string): Promise<SyncRecord | null> {
  const found = await byKind(db, kind, id);
  return found[0] ?? null;
}

export async function countPending(db: SqlExecutor): Promise<number> {
  const row = await first(
    db,
    `SELECT (
      (SELECT COUNT(*) FROM trips WHERE dirty = 1)
      + (SELECT COUNT(*) FROM members WHERE dirty = 1)
      + (SELECT COUNT(*) FROM activities a WHERE a.dirty = 1 OR EXISTS (
          SELECT 1 FROM activity_attendees t WHERE t.activity_id = a.id AND t.dirty = 1))
      + (SELECT COUNT(*) FROM polls p WHERE p.dirty = 1 OR EXISTS (
          SELECT 1 FROM poll_options o WHERE o.poll_id = p.id AND o.dirty = 1) OR EXISTS (
          SELECT 1 FROM poll_votes v WHERE v.poll_id = p.id AND v.dirty = 1))
      + (SELECT COUNT(*) FROM expenses e WHERE e.dirty = 1 OR EXISTS (
          SELECT 1 FROM expense_shares s WHERE s.expense_id = e.id AND s.dirty = 1))
      + (SELECT COUNT(*) FROM settlements WHERE dirty = 1)
      + (SELECT COUNT(*) FROM checklist_items WHERE dirty = 1)
      + (SELECT COUNT(*) FROM feed_posts WHERE dirty = 1)
      + (SELECT COUNT(*) FROM vault_items WHERE dirty = 1)
    ) AS pending`,
    [],
  );
  return row ? integer(row, "pending") : 0;
}

export async function inviteCodeFor(db: SqlExecutor, tripId: string): Promise<string | null> {
  const row = await first(db, `SELECT invite_code FROM trips WHERE id = $1 AND deleted_at IS NULL`, [tripId]);
  return row && typeof row.invite_code === "string" ? row.invite_code : null;
}

const EPOCH = "1970-01-01T00:00:00.000Z";

export async function readCursor(db: SqlExecutor): Promise<string> {
  const row = await first(db, `SELECT value FROM sync_state WHERE key = 'last_pulled_at'`, []);
  const value = row?.value;
  return typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : EPOCH;
}
