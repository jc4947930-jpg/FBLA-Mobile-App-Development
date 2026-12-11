import type { Settlement, SettlementDraft } from "../../domain";
import { createId } from "../../lib/ids";
import { positiveCents } from "../../lib/money";
import type { MemoryStore } from "./memoryStore";
import { stampNew, type Clock } from "./rows";
import { exec, integer, rows, syncFrom, text } from "./sqliteRead";
import type { SettlementRepository, SqlExecutor } from "./types";

const SELECT = `id, trip_id, from_member_id, to_member_id, amount_cents, settled_at, created_at, updated_at, deleted_at, dirty`;

function settlementFrom(row: Record<string, unknown>): Settlement {
  return {
    id: text(row, "id"),
    tripId: text(row, "trip_id"),
    fromMemberId: text(row, "from_member_id"),
    toMemberId: text(row, "to_member_id"),
    amountCents: integer(row, "amount_cents"),
    settledAt: text(row, "settled_at"),
    ...syncFrom(row),
  };
}

export function memorySettlements(store: MemoryStore, clock: Clock): SettlementRepository {
  return {
    async insert(draft) {
      const row: Settlement = {
        id: createId(),
        ...draft,
        amountCents: positiveCents(draft.amountCents, "amountCents"),
        ...stampNew(clock()),
      };
      store.settlements.push(row);
      return row;
    },
    async listByTrip(tripId) {
      return store.settlements
        .filter((row) => row.tripId === tripId && row.deletedAt === null)
        .sort((a, b) => a.settledAt.localeCompare(b.settledAt) || a.createdAt.localeCompare(b.createdAt));
    },
  };
}

export function sqliteSettlements(db: SqlExecutor, clock: Clock): SettlementRepository {
  return {
    async insert(draft: SettlementDraft) {
      const now = clock();
      const row: Settlement = {
        id: createId(),
        ...draft,
        amountCents: positiveCents(draft.amountCents, "amountCents"),
        ...stampNew(now),
      };
      await exec(
        db,
        `INSERT INTO settlements (
           id, trip_id, from_member_id, to_member_id, amount_cents, settled_at,
           created_at, updated_at, deleted_at, dirty
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NULL, 1)`,
        [
          row.id,
          row.tripId,
          row.fromMemberId,
          row.toMemberId,
          row.amountCents,
          row.settledAt,
          row.createdAt,
          row.updatedAt,
        ],
      );
      return row;
    },
    async listByTrip(tripId) {
      const found = await rows(
        db,
        `SELECT ${SELECT} FROM settlements WHERE trip_id = $1 AND deleted_at IS NULL ORDER BY settled_at, created_at`,
        [tripId],
      );
      return found.map(settlementFrom);
    },
  };
}
