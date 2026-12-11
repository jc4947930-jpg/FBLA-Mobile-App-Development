import { invoke } from "@tauri-apps/api/core";
import type { Repositories } from "../data/repositories";
import type {
  Expense,
  ExpenseCheck,
  ExpenseDraft,
  ExpensePatch,
  Member,
  Settlement,
  ShareDraft,
  SplitMode,
  Transfer,
  Trip,
  ValidationIssue,
} from "../domain";
import { err, fromPromise, ok, type Result } from "../lib/result";
import { isTauriRuntime } from "./runtime";
import { getRepositories } from "./trips";

export interface BudgetSnapshot {
  trip: Trip;
  members: Member[];
  expenses: Expense[];
  settlements: Settlement[];
  transfers: Transfer[];
}

/**
 * Same sentences as domain/expense.rs. The phone calls the command;
 * tests and the browser preview use this copy.
 */
export function localExpenseIssues(check: ExpenseCheck): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (check.amountCents <= 0) {
    issues.push({
      field: "amount",
      code: "amount_not_positive",
      message: "Enter an amount greater than zero",
    });
  }
  if (!check.memberIds.includes(check.paidByMemberId)) {
    issues.push({
      field: "paidByMemberId",
      code: "payer_not_member",
      message: "Choose a payer who is on this trip",
    });
  }
  const shareIssue = shareProblem(check);
  if (shareIssue) issues.push(shareIssue);
  return issues;
}

function shareProblem(check: ExpenseCheck): ValidationIssue | null {
  const seen = new Set<string>();
  let sum = 0;
  for (const share of check.shares) {
    if (share.shareCents < 0) {
      return { field: "shares", code: "share_negative", message: "A share cannot be negative" };
    }
    if (seen.has(share.memberId)) {
      return { field: "shares", code: "duplicate_share", message: "Each person can only have one share" };
    }
    seen.add(share.memberId);
    if (!check.memberIds.includes(share.memberId)) {
      return {
        field: "shares",
        code: "share_not_member",
        message: "Every share has to be a person on this trip",
      };
    }
    sum += share.shareCents;
    if (!Number.isSafeInteger(sum)) {
      return { field: "shares", code: "shares_not_exact", message: "Shares must add up to the amount exactly" };
    }
  }
  if (sum !== check.amountCents) {
    return { field: "shares", code: "shares_not_exact", message: "Shares must add up to the amount exactly" };
  }
  return null;
}

export async function validateExpense(check: ExpenseCheck): Promise<Result<void, ValidationIssue[]>> {
  if (!isTauriRuntime()) {
    const issues = localExpenseIssues(check);
    return issues.length > 0 ? err(issues) : ok(undefined);
  }
  const invoked = await fromPromise(
    invoke<ValidationIssue[]>("validate_expense", { check }),
    "Could not check the expense.",
  );
  if (!invoked.ok) return err([{ field: "form", code: "unavailable", message: invoked.error }]);
  return invoked.value.length > 0 ? err(invoked.value) : ok(undefined);
}

/** On the phone, equal and percent leftover cents come from Rust. Custom amounts stay as typed. */
export async function sharesForSave(
  mode: SplitMode,
  amountCents: number,
  memberIds: string[],
  weights: number[],
  payerId: string,
  drafted: ShareDraft[],
): Promise<Result<ShareDraft[], string>> {
  if (mode === "custom" || !isTauriRuntime()) return ok(drafted);
  return fromPromise(
    invoke<ShareDraft[]>("allocate_shares", { amountCents, memberIds, weights, payerId }),
    "Could not split the amount.",
  );
}

export async function loadBudget(tripId: string): Promise<Result<BudgetSnapshot | null, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  const loaded = await fromPromise(readBudget(ready.value, tripId), "Could not load the budget.");
  if (!loaded.ok) return loaded;
  if (!loaded.value) return ok(null);
  const transfers = await settleTrip(loaded.value.expenses, loaded.value.settlements);
  if (!transfers.ok) return transfers;
  return ok({ ...loaded.value, transfers: transfers.value });
}

async function readBudget(repos: Repositories, tripId: string) {
  const trip = await repos.trips.get(tripId);
  if (!trip) return null;
  const [members, expenses, settlements] = await Promise.all([
    repos.members.listByTrip(tripId),
    repos.expenses.listByTrip(tripId),
    repos.settlements.listByTrip(tripId),
  ]);
  return { trip, members, expenses, settlements };
}

export async function settleTrip(
  expenses: Expense[],
  settlements: Settlement[],
): Promise<Result<Transfer[], string>> {
  if (!isTauriRuntime()) return err("Open Tagalong on the phone to settle up.");
  return fromPromise(
    invoke<Transfer[]>("settle_up", {
      expenses: expenses.map((expense) => ({
        id: expense.id,
        amountCents: expense.amountCents,
        paidByMemberId: expense.paidByMemberId,
      })),
      shares: expenses.flatMap((expense) =>
        expense.shares.map((share) => ({
          expenseId: expense.id,
          memberId: share.memberId,
          shareCents: share.shareCents,
        })),
      ),
      settlements: settlements.map((settlement) => ({
        fromMemberId: settlement.fromMemberId,
        toMemberId: settlement.toMemberId,
        amountCents: settlement.amountCents,
      })),
    }),
    "Could not settle up.",
  );
}

export async function createExpense(draft: ExpenseDraft): Promise<Result<Expense, string>> {
  return withExpenses((expenses) => expenses.insert(draft), "Could not add the expense.");
}

export async function updateExpense(id: string, draft: ExpenseDraft): Promise<Result<Expense, string>> {
  const patch: ExpensePatch = {
    title: draft.title,
    amountCents: draft.amountCents,
    currency: draft.currency,
    paidByMemberId: draft.paidByMemberId,
    expenseDate: draft.expenseDate,
    category: draft.category,
    splitMode: draft.splitMode,
    shares: draft.shares,
  };
  return withExpenses((expenses) => expenses.update(id, patch), "Could not save the expense.");
}

export async function deleteExpense(id: string): Promise<Result<void, string>> {
  return withExpenses((expenses) => expenses.remove(id), "Could not delete the expense.");
}

export async function markPaid(tripId: string, transfer: Transfer): Promise<Result<Settlement, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  return fromPromise(
    ready.value.settlements.insert({
      tripId,
      fromMemberId: transfer.fromMemberId,
      toMemberId: transfer.toMemberId,
      amountCents: transfer.amountCents,
      settledAt: new Date().toISOString(),
    }),
    "Could not mark that payment.",
  );
}

export async function saveBudgetTarget(tripId: string, cents: number | null): Promise<Result<Trip, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  return fromPromise(
    ready.value.trips.update(tripId, { budgetTargetCents: cents }),
    "Could not save the budget.",
  );
}

function withExpenses<T>(
  run: (expenses: Repositories["expenses"]) => Promise<T>,
  message: string,
): Promise<Result<T, string>> {
  return getRepositories().then((ready) => {
    if (!ready.ok) return ready;
    return fromPromise(run(ready.value.expenses), message);
  });
}
