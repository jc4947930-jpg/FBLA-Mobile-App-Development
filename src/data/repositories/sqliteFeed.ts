import { createId } from "../../lib/ids";
import type { SqlExecutor } from "./types";
import type { FeedRepository } from "./types";
import { NotFoundError, onlyDefined, stampNew, type Clock } from "./rows";
import { exec, feedFrom, first, rows, write } from "./sqliteRead";

const FEED_SELECT = `id, trip_id, author_member_id, kind, body, created_at, updated_at, deleted_at, dirty`;

export function sqliteFeed(db: SqlExecutor, clock: Clock): FeedRepository {
  return {
    async insert(draft) {
      const row = { id: createId(), ...draft, ...stampNew(clock()) };
      await exec(
        db,
        `INSERT INTO feed_posts (id, trip_id, author_member_id, kind, body, created_at, updated_at, deleted_at, dirty)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NULL, 1)`,
        [row.id, row.tripId, row.authorMemberId, row.kind, row.body, row.createdAt, row.updatedAt],
      );
      return row;
    },
    async listByTrip(tripId) {
      const found = await rows(
        db,
        `SELECT ${FEED_SELECT} FROM feed_posts WHERE trip_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC`,
        [tripId],
      );
      return found.map(feedFrom);
    },
    async update(id, patch) {
      const current = await first(
        db,
        `SELECT ${FEED_SELECT} FROM feed_posts WHERE id = $1 AND deleted_at IS NULL`,
        [id],
      );
      if (!current) throw new NotFoundError("feed post", id);
      const next = { ...feedFrom(current), ...onlyDefined(patch), updatedAt: clock(), dirty: true };
      await write(
        db,
        `UPDATE feed_posts SET author_member_id = $1, kind = $2, body = $3, updated_at = $4, dirty = 1
         WHERE id = $5 AND deleted_at IS NULL`,
        [next.authorMemberId, next.kind, next.body, next.updatedAt, id],
        "feed post",
        id,
      );
      return next;
    },
    async remove(id) {
      const now = clock();
      await write(
        db,
        `UPDATE feed_posts SET deleted_at = $1, updated_at = $1, dirty = 1 WHERE id = $2 AND deleted_at IS NULL`,
        [now, id],
        "feed post",
        id,
      );
    },
  };
}
