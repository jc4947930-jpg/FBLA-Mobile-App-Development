import type { Expense, ExpenseShare } from "../../domain";
import { createId } from "../../lib/ids";
import { positiveCents, requireCents } from "../../lib/money";
import { NotFoundError, onlyDefined, stampNew, type Clock } from "./rows";
import { exec, expenseBaseFrom, first, placeholders, rows, shareFrom, write } from "./sqliteRead";
import type { ExpenseRepository, SqlExecutor } from "./types";

const SELECT = `id, trip_id, title, amount_cents, currency, paid_by_member_id, expense_date, category, split_mode, created_at, updated_at, deleted_at, dirty`;
const SHARE_SELECT = `expense_id, member_id, share_cents, created_at, updated_at, deleted_at, dirty`;

function indexedShares(shares: { memberId: string; shareCents: number }[]): Map<string, number> {
  const wanted = new Map<string, number>();
  for (const share of shares) {
    if (wanted.has(share.memberId)) throw new Error("duplicate share for member");
    wanted.set(share.memberId, requireCents(share.shareCents, "shareCents"));
  }
  return wanted;
}

async function hydrate(db: SqlExecutor, bases: Array<Omit<Expense, "shares">>): Promise<Expense[]> {
  if (bases.length === 0) return [];
  const ids = bases.map((row) => row.id);
  const found = await rows(
    db,
    `SELECT ${SHARE_SELECT} FROM expense_shares
     WHERE deleted_at IS NULL AND expense_id IN (${placeholders(1, ids.length)})`,
    ids,
  );
  const grouped = new Map<string, ExpenseShare[]>();
  for (const share of found.map(shareFrom)) {
    const list = grouped.get(share.expenseId) ?? [];
    list.push(share);
    grouped.set(share.expenseId, list);
  }
  return bases.map((row) => ({ ...row, shares: grouped.get(row.id) ?? [] }));
}

/**
 * The expense row and its shares are separate statements. plugin-sql has no
 * transaction API, so a failure between them can leave the expense without shares.
 * Phase 5 owns making that pair atomic.
 */
async function replaceShares(
  db: SqlExecutor,
  expenseId: string,
  shares: { memberId: string; shareCents: number }[],
  now: string,
): Promise<void> {
  const wanted = indexedShares(shares);
  await exec(
    db,
    `UPDATE expense_shares SET deleted_at = $1, updated_at = $1, dirty = 1
     WHERE expense_id = $2 AND deleted_at IS NULL`,
    [now, expenseId],
  );
  for (const [memberId, shareCents] of wanted) {
    await exec(
      db,
      `INSERT INTO expense_shares (expense_id, member_id, share_cents, created_at, updated_at, deleted_at, dirty)
       VALUES ($1, $2, $3, $4, $5, NULL, 1)
       ON CONFLICT (expense_id, member_id) DO UPDATE SET
         share_cents = excluded.share_cents, updated_at = excluded.updated_at, deleted_at = NULL, dirty = 1`,
      [expenseId, memberId, shareCents, now, now],
    );
  }
}

export function sqliteExpenses(db: SqlExecutor, clock: Clock): ExpenseRepository {
  return {
    async insert(draft) {
      const now = clock();
      const amountCents = positiveCents(draft.amountCents, "amountCents");
      const { shares, ...rest } = draft;
      const row: Expense = {
        id: createId(),
        ...rest,
        amountCents,
        shares: [],
        ...stampNew(now),
      };
      await exec(
        db,
        `INSERT INTO expenses (
           id, trip_id, title, amount_cents, currency, paid_by_member_id, expense_date, category, split_mode,
           created_at, updated_at, deleted_at, dirty
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NULL, 1)`,
        [
          row.id,
          row.tripId,
          row.title,
          row.amountCents,
          row.currency,
          row.paidByMemberId,
          row.expenseDate,
          row.category,
          row.splitMode,
          row.createdAt,
          row.updatedAt,
        ],
      );
      await replaceShares(db, row.id, shares, now);
      const [hydrated] = await hydrate(db, [row]);
      return hydrated ?? row;
    },
    async listByTrip(tripId) {
      const found = await rows(
        db,
        `SELECT ${SELECT} FROM expenses WHERE trip_id = $1 AND deleted_at IS NULL ORDER BY expense_date, created_at`,
        [tripId],
      );
      return hydrate(db, found.map(expenseBaseFrom));
    },
    async update(id, patch) {
      const currentRow = await first(
        db,
        `SELECT ${SELECT} FROM expenses WHERE id = $1 AND deleted_at IS NULL`,
        [id],
      );
      if (!currentRow) throw new NotFoundError("expense", id);
      const [current] = await hydrate(db, [expenseBaseFrom(currentRow)]);
      if (!current) throw new NotFoundError("expense", id);
      const now = clock();
      const { shares: nextShares, amountCents, ...rest } = onlyDefined(patch);
      const next: Expense = {
        ...current,
        ...rest,
        amountCents:
          amountCents === undefined ? current.amountCents : positiveCents(amountCents, "amountCents"),
        shares: current.shares,
        updatedAt: now,
        dirty: true,
      };
      await write(
        db,
        `UPDATE expenses SET title = $1, amount_cents = $2, currency = $3, paid_by_member_id = $4, expense_date = $5,
           category = $6, split_mode = $7, updated_at = $8, dirty = 1
         WHERE id = $9 AND deleted_at IS NULL`,
        [
          next.title,
          next.amountCents,
          next.currency,
          next.paidByMemberId,
          next.expenseDate,
          next.category,
          next.splitMode,
          next.updatedAt,
          id,
        ],
        "expense",
        id,
      );
      if (nextShares) {
        await replaceShares(db, id, nextShares, now);
        const [hydrated] = await hydrate(db, [next]);
        return hydrated ?? next;
      }
      return next;
    },
    async remove(id) {
      const now = clock();
      await write(
        db,
        `UPDATE expenses SET deleted_at = $1, updated_at = $1, dirty = 1 WHERE id = $2 AND deleted_at IS NULL`,
        [now, id],
        "expense",
        id,
      );
      await replaceShares(db, id, [], now);
    },
  };
}
