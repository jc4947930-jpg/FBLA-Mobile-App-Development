import type {
  Activity,
  ChecklistGroup,
  ChecklistItem,
  Expense,
  ExpenseShare,
  FeedKind,
  FeedPost,
  Member,
  VaultItem,
  VaultVisibility,
  MemberRole,
  Poll,
  PollOption,
  PollVote,
  SplitMode,
  SyncMeta,
  Trip,
  TripStatus,
} from "../../domain";
import type { SqlExecutor, SqlValue } from "./types";
import { NotFoundError } from "./rows";

export function text(row: Record<string, unknown>, field: string): string {
  const value = row[field];
  if (typeof value !== "string") throw new Error(`${field} must be text`);
  return value;
}

export function textOrNull(row: Record<string, unknown>, field: string): string | null {
  const value = row[field];
  if (value === null) return null;
  if (typeof value === "string") return value;
  throw new Error(`${field} must be text or null`);
}

export function integer(row: Record<string, unknown>, field: string): number {
  const value = row[field];
  if (typeof value === "number" && Number.isSafeInteger(value)) return value;
  throw new Error(`${field} must be an integer`);
}

export function integerOrNull(row: Record<string, unknown>, field: string): number | null {
  if (row[field] === null) return null;
  return integer(row, field);
}

export function flag(row: Record<string, unknown>, field: string): boolean {
  const value = row[field];
  if (value === 1 || value === true) return true;
  if (value === 0 || value === false) return false;
  throw new Error(`${field} must be 0 or 1`);
}

function oneOf<T extends string>(value: string, allowed: readonly T[], field: string): T {
  if ((allowed as readonly string[]).includes(value)) return value as T;
  throw new Error(`${field} is invalid`);
}

export function syncFrom(row: Record<string, unknown>): SyncMeta {
  return {
    createdAt: text(row, "created_at"),
    updatedAt: text(row, "updated_at"),
    deletedAt: textOrNull(row, "deleted_at"),
    dirty: flag(row, "dirty"),
  };
}

export function bit(value: boolean): number {
  return value ? 1 : 0;
}

// `dirty = 1` is a SQL literal. The plugin binds JS numbers as floats, and a
// literal keeps the sync flag an integer even if a bind were coerced.

export async function exec(db: SqlExecutor, sql: string, params: SqlValue[] = []): Promise<void> {
  await db.execute(sql, params);
}

export async function write(
  db: SqlExecutor,
  sql: string,
  params: SqlValue[],
  entity: string,
  id: string,
): Promise<void> {
  const result = await db.execute(sql, params);
  if (result.rowsAffected === 0) throw new NotFoundError(entity, id);
}

export async function rows(
  db: SqlExecutor,
  sql: string,
  params: SqlValue[] = [],
): Promise<Array<Record<string, unknown>>> {
  return db.select(sql, params);
}

export async function first(
  db: SqlExecutor,
  sql: string,
  params: SqlValue[],
): Promise<Record<string, unknown> | null> {
  const found = await db.select(sql, params);
  return found[0] ?? null;
}

export function placeholders(start: number, count: number): string {
  return Array.from({ length: count }, (_, index) => `$${start + index}`).join(", ");
}

const TRIP_STATUS = ["planning", "active", "completed"] as const;
const ROLES = ["organizer", "traveler"] as const;
const SPLITS = ["equal", "custom", "percent"] as const;
const GROUPS = ["packing", "todo"] as const;
const KINDS = ["announcement", "update", "poll_ref"] as const;
const VISIBILITY = ["all", "organizer"] as const;

export function tripFrom(row: Record<string, unknown>): Trip {
  return {
    id: text(row, "id"),
    name: text(row, "name"),
    destination: text(row, "destination"),
    startDate: text(row, "start_date"),
    endDate: text(row, "end_date"),
    currency: text(row, "currency"),
    status: oneOf<TripStatus>(text(row, "status"), TRIP_STATUS, "status"),
    inviteCode: text(row, "invite_code"),
    coverEmoji: text(row, "cover_emoji"),
    budgetTargetCents: integerOrNull(row, "budget_target_cents"),
    ...syncFrom(row),
  };
}

export function memberFrom(row: Record<string, unknown>): Member {
  return {
    id: text(row, "id"),
    tripId: text(row, "trip_id"),
    displayName: text(row, "display_name"),
    role: oneOf<MemberRole>(text(row, "role"), ROLES, "role"),
    colorToken: text(row, "color_token"),
    isMe: flag(row, "is_me"),
    ...syncFrom(row),
  };
}

export function activityBaseFrom(row: Record<string, unknown>): Omit<Activity, "attendeeIds"> {
  return {
    id: text(row, "id"),
    tripId: text(row, "trip_id"),
    day: text(row, "day"),
    startTime: text(row, "start_time"),
    endTime: text(row, "end_time"),
    title: text(row, "title"),
    location: text(row, "location"),
    notes: text(row, "notes"),
    estCostCents: integerOrNull(row, "est_cost_cents"),
    createdBy: text(row, "created_by"),
    ...syncFrom(row),
  };
}

export function expenseBaseFrom(row: Record<string, unknown>): Omit<Expense, "shares"> {
  return {
    id: text(row, "id"),
    tripId: text(row, "trip_id"),
    title: text(row, "title"),
    amountCents: integer(row, "amount_cents"),
    currency: text(row, "currency"),
    paidByMemberId: text(row, "paid_by_member_id"),
    expenseDate: text(row, "expense_date"),
    category: text(row, "category"),
    splitMode: oneOf<SplitMode>(text(row, "split_mode"), SPLITS, "split_mode"),
    ...syncFrom(row),
  };
}

export function shareFrom(row: Record<string, unknown>): ExpenseShare {
  return {
    expenseId: text(row, "expense_id"),
    memberId: text(row, "member_id"),
    shareCents: integer(row, "share_cents"),
    ...syncFrom(row),
  };
}

export function checklistFrom(row: Record<string, unknown>): ChecklistItem {
  return {
    id: text(row, "id"),
    tripId: text(row, "trip_id"),
    text: text(row, "text"),
    group: oneOf<ChecklistGroup>(text(row, "group"), GROUPS, "group"),
    assigneeMemberId: textOrNull(row, "assignee_member_id"),
    done: flag(row, "done"),
    ...syncFrom(row),
  };
}

export function feedFrom(row: Record<string, unknown>): FeedPost {
  return {
    id: text(row, "id"),
    tripId: text(row, "trip_id"),
    authorMemberId: text(row, "author_member_id"),
    kind: oneOf<FeedKind>(text(row, "kind"), KINDS, "kind"),
    body: text(row, "body"),
    ...syncFrom(row),
  };
}

export function vaultFrom(row: Record<string, unknown>): VaultItem {
  return {
    id: text(row, "id"),
    tripId: text(row, "trip_id"),
    label: text(row, "label"),
    bodyEncrypted: text(row, "body_encrypted"),
    visibility: oneOf<VaultVisibility>(text(row, "visibility"), VISIBILITY, "visibility"),
    ...syncFrom(row),
  };
}

export function pollBaseFrom(row: Record<string, unknown>): Omit<Poll, "options" | "votes"> {
  return {
    id: text(row, "id"),
    tripId: text(row, "trip_id"),
    question: text(row, "question"),
    closesAt: textOrNull(row, "closes_at"),
    createdBy: text(row, "created_by"),
    ...syncFrom(row),
  };
}

export function optionFrom(row: Record<string, unknown>): PollOption {
  return {
    id: text(row, "id"),
    pollId: text(row, "poll_id"),
    label: text(row, "label"),
    activityDraftJson: textOrNull(row, "activity_draft_json"),
    ...syncFrom(row),
  };
}

export function voteFrom(row: Record<string, unknown>): PollVote {
  return {
    pollId: text(row, "poll_id"),
    optionId: text(row, "option_id"),
    memberId: text(row, "member_id"),
    ...syncFrom(row),
  };
}
