export interface SyncRecord {
  id: string;
  tripId: string;
  kind: string;
  updatedAt: string;
  deleted: boolean;
  data: Record<string, unknown>;
}

export interface MergeOutcome {
  /** The row that should stay. */
  winner: SyncRecord;
  /** True when the remote row replaces what this phone has stored. */
  writeLocal: boolean;
  /** True when this phone's row is newer and still needs a push. */
  dirty: boolean;
}

/** Postgres sends offsets (`+00:00`); this phone stores `Z`. Compare the instant. */
export function compareUpdatedAt(left: string, right: string): number {
  const a = Date.parse(left);
  const b = Date.parse(right);
  if (Number.isNaN(a) || Number.isNaN(b)) return left.localeCompare(right);
  return a - b;
}

/** Newest `updated_at` wins. An equal instant is the same row pulled again, so nothing changes. */
export function mergeRecords(local: SyncRecord | null, remote: SyncRecord): MergeOutcome {
  if (!local) return { winner: remote, writeLocal: true, dirty: false };
  const cmp = compareUpdatedAt(local.updatedAt, remote.updatedAt);
  if (cmp < 0) return { winner: remote, writeLocal: true, dirty: false };
  if (cmp > 0) return { winner: local, writeLocal: false, dirty: true };
  return { winner: local, writeLocal: false, dirty: false };
}

const KIND_ORDER = [
  "trip",
  "member",
  "activity",
  "poll",
  "expense",
  "settlement",
  "checklist_item",
  "feed_post",
  "vault_item",
] as const;

export function kindRank(kind: string): number {
  const index = KIND_ORDER.indexOf(kind as (typeof KIND_ORDER)[number]);
  return index < 0 ? KIND_ORDER.length : index;
}
