import { createId } from "../../lib/ids";
import type { SqlExecutor, VaultRepository } from "./types";
import { NotFoundError, onlyDefined, stampNew, type Clock } from "./rows";
import { exec, first, rows, vaultFrom, write } from "./sqliteRead";

const VAULT_SELECT = `id, trip_id, label, body_encrypted, visibility, created_at, updated_at, deleted_at, dirty`;

export function sqliteVault(db: SqlExecutor, clock: Clock): VaultRepository {
  return {
    async insert(draft) {
      const row = { id: createId(), ...draft, ...stampNew(clock()) };
      await exec(
        db,
        `INSERT INTO vault_items (id, trip_id, label, body_encrypted, visibility, created_at, updated_at, deleted_at, dirty)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NULL, 1)`,
        [row.id, row.tripId, row.label, row.bodyEncrypted, row.visibility, row.createdAt, row.updatedAt],
      );
      return row;
    },
    async listByTrip(tripId) {
      const found = await rows(
        db,
        `SELECT ${VAULT_SELECT} FROM vault_items WHERE trip_id = $1 AND deleted_at IS NULL ORDER BY created_at`,
        [tripId],
      );
      return found.map(vaultFrom);
    },
    async update(id, patch) {
      const current = await first(
        db,
        `SELECT ${VAULT_SELECT} FROM vault_items WHERE id = $1 AND deleted_at IS NULL`,
        [id],
      );
      if (!current) throw new NotFoundError("vault item", id);
      const next = { ...vaultFrom(current), ...onlyDefined(patch), updatedAt: clock(), dirty: true as const };
      await write(
        db,
        `UPDATE vault_items SET label = $1, body_encrypted = $2, visibility = $3, updated_at = $4, dirty = 1
         WHERE id = $5 AND deleted_at IS NULL`,
        [next.label, next.bodyEncrypted, next.visibility, next.updatedAt, id],
        "vault item",
        id,
      );
      return next;
    },
    async remove(id) {
      const now = clock();
      await write(
        db,
        `UPDATE vault_items SET deleted_at = $1, updated_at = $1, dirty = 1 WHERE id = $2 AND deleted_at IS NULL`,
        [now, id],
        "vault item",
        id,
      );
    },
  };
}
