import type { Poll, PollOption, PollVote } from "../../domain";
import { createId } from "../../lib/ids";
import { NotFoundError, stampNew, type Clock } from "./rows";
import {
  exec,
  first,
  optionFrom,
  placeholders,
  pollBaseFrom,
  rows,
  text,
  voteFrom,
  write,
} from "./sqliteRead";
import type { PollRepository, SqlExecutor } from "./types";

const SELECT = `id, trip_id, question, closes_at, created_by, created_at, updated_at, deleted_at, dirty`;
const OPTION_SELECT = `id, poll_id, label, activity_draft_json, created_at, updated_at, deleted_at, dirty`;
const VOTE_SELECT = `poll_id, option_id, member_id, created_at, updated_at, deleted_at, dirty`;

async function hydrate(db: SqlExecutor, bases: Array<Omit<Poll, "options" | "votes">>): Promise<Poll[]> {
  if (bases.length === 0) return [];
  const ids = bases.map((row) => row.id);
  const clause = placeholders(1, ids.length);
  const [optionRows, voteRows] = await Promise.all([
    rows(db, `SELECT ${OPTION_SELECT} FROM poll_options WHERE deleted_at IS NULL AND poll_id IN (${clause})`, ids),
    rows(db, `SELECT ${VOTE_SELECT} FROM poll_votes WHERE deleted_at IS NULL AND poll_id IN (${clause})`, ids),
  ]);
  const options = new Map<string, PollOption[]>();
  for (const option of optionRows.map(optionFrom)) {
    const list = options.get(option.pollId) ?? [];
    list.push(option);
    options.set(option.pollId, list);
  }
  const votes = new Map<string, PollVote[]>();
  for (const vote of voteRows.map(voteFrom)) {
    const list = votes.get(vote.pollId) ?? [];
    list.push(vote);
    votes.set(vote.pollId, list);
  }
  return bases.map((row) => ({
    ...row,
    options: options.get(row.id) ?? [],
    votes: votes.get(row.id) ?? [],
  }));
}

export function sqlitePolls(db: SqlExecutor, clock: Clock): PollRepository {
  return {
    async insert(draft) {
      const now = clock();
      const row = { id: createId(), ...draft, options: [], votes: [], ...stampNew(now) };
      await exec(
        db,
        `INSERT INTO polls (id, trip_id, question, closes_at, created_by, created_at, updated_at, deleted_at, dirty)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NULL, 1)`,
        [row.id, row.tripId, row.question, row.closesAt, row.createdBy, row.createdAt, row.updatedAt],
      );
      for (const option of draft.options) {
        await exec(
          db,
          `INSERT INTO poll_options (id, poll_id, label, activity_draft_json, created_at, updated_at, deleted_at, dirty)
           VALUES ($1, $2, $3, $4, $5, $6, NULL, 1)`,
          [createId(), row.id, option.label, option.activityDraftJson, now, now],
        );
      }
      const [hydrated] = await hydrate(db, [row]);
      return hydrated ?? row;
    },
    async listByTrip(tripId) {
      const found = await rows(
        db,
        `SELECT ${SELECT} FROM polls WHERE trip_id = $1 AND deleted_at IS NULL ORDER BY created_at`,
        [tripId],
      );
      return hydrate(db, found.map(pollBaseFrom));
    },
    async vote(draft) {
      const option = await first(
        db,
        `SELECT poll_id FROM poll_options WHERE id = $1 AND deleted_at IS NULL`,
        [draft.optionId],
      );
      if (!option || text(option, "poll_id") !== draft.pollId) {
        throw new NotFoundError("poll option", draft.optionId);
      }
      const now = clock();
      await exec(
        db,
        `INSERT INTO poll_votes (poll_id, option_id, member_id, created_at, updated_at, deleted_at, dirty)
         VALUES ($1, $2, $3, $4, $5, NULL, 1)
         ON CONFLICT (poll_id, member_id) DO UPDATE SET
           option_id = excluded.option_id, updated_at = excluded.updated_at, deleted_at = NULL, dirty = 1`,
        [draft.pollId, draft.optionId, draft.memberId, now, now],
      );
      const saved = await first(
        db,
        `SELECT ${VOTE_SELECT} FROM poll_votes WHERE poll_id = $1 AND member_id = $2`,
        [draft.pollId, draft.memberId],
      );
      if (!saved) throw new NotFoundError("poll vote", draft.memberId);
      return voteFrom(saved);
    },
    async remove(id) {
      const now = clock();
      await write(
        db,
        `UPDATE polls SET deleted_at = $1, updated_at = $1, dirty = 1 WHERE id = $2 AND deleted_at IS NULL`,
        [now, id],
        "poll",
        id,
      );
      await exec(
        db,
        `UPDATE poll_options SET deleted_at = $1, updated_at = $1, dirty = 1 WHERE poll_id = $2 AND deleted_at IS NULL`,
        [now, id],
      );
      await exec(
        db,
        `UPDATE poll_votes SET deleted_at = $1, updated_at = $1, dirty = 1 WHERE poll_id = $2 AND deleted_at IS NULL`,
        [now, id],
      );
    },
  };
}
