import type { Expense, Member, ShareDraft, SplitMode, ValidationIssue } from "../../domain";
import { formatCents, parseCents } from "../../lib/money";

export interface ExpenseFormValue {
  title: string;
  amount: string;
  payerId: string;
  expenseDate: string;
  category: string;
  splitMode: SplitMode;
  custom: Record<string, string>;
  percent: Record<string, string>;
}

export interface SharePlan {
  shares: ShareDraft[];
  label: string;
  issues: ValidationIssue[];
}

export function emptyExpenseForm(payerId: string, expenseDate: string, memberIds: string[]): ExpenseFormValue {
  const custom: Record<string, string> = {};
  const percent: Record<string, string> = {};
  for (const id of memberIds) {
    custom[id] = "";
    percent[id] = "";
  }
  return {
    title: "",
    amount: "",
    payerId,
    expenseDate,
    category: "",
    splitMode: "equal",
    custom,
    percent,
  };
}

export function centsToInput(cents: number): string {
  const whole = Math.trunc(cents / 100);
  const fraction = String(Math.abs(cents) % 100).padStart(2, "0");
  return `${whole}.${fraction}`;
}

export function money(cents: number, currency: string): string {
  const formatted = formatCents(cents, currency);
  return formatted.ok ? formatted.value : "an unreadable amount";
}

/** Integer division. Leftover cents go to the payer, matching domain/settle.rs. */
export function allocateShares(
  amountCents: number,
  memberIds: string[],
  weights: number[],
  payerId: string,
): ShareDraft[] | null {
  if (amountCents <= 0 || memberIds.length === 0 || memberIds.length !== weights.length) return null;
  if (weights.some((weight) => !Number.isSafeInteger(weight) || weight < 0)) return null;
  if (!Number.isSafeInteger(amountCents)) return null;
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (!Number.isSafeInteger(total) || total <= 0) return null;
  const shares = weights.map((weight) => {
    const product = amountCents * weight;
    if (!Number.isSafeInteger(product)) return Number.NaN;
    return Math.floor(product / total);
  });
  if (shares.some((share) => !Number.isSafeInteger(share))) return null;
  const assigned = shares.reduce((sum, share) => sum + share, 0);
  const payerIndex = Math.max(0, memberIds.indexOf(payerId));
  const slot = shares[payerIndex];
  if (slot === undefined) return null;
  shares[payerIndex] = slot + (amountCents - assigned);
  return memberIds.map((memberId, index) => ({ memberId, shareCents: shares[index] ?? 0 }));
}

export function planShares(
  form: ExpenseFormValue,
  memberIds: string[],
  currency: string,
): SharePlan {
  if (memberIds.length === 0) {
    return { shares: [], label: "Add a traveler before splitting", issues: [] };
  }
  const amount = parseCents(form.amount);
  if (form.splitMode === "equal") {
    if (!amount.ok) return { shares: [], label: "Enter an amount to split", issues: [] };
    const shares = allocateShares(amount.value, memberIds, memberIds.map(() => 1), form.payerId) ?? [];
    return { shares, label: remainingText(0, currency), issues: [] };
  }
  if (form.splitMode === "percent") return percentPlan(form, memberIds, currency, amount);
  return customPlan(form, memberIds, currency, amount);
}

function remainingText(cents: number, currency: string): string {
  if (cents < 0) return `${money(-cents, currency)} over the amount`;
  return `${money(cents, currency)} left to assign`;
}

function customPlan(
  form: ExpenseFormValue,
  memberIds: string[],
  currency: string,
  amount: ReturnType<typeof parseCents>,
): SharePlan {
  const issues: ValidationIssue[] = [];
  const shares: ShareDraft[] = [];
  let assigned = 0;
  for (const memberId of memberIds) {
    const text = (form.custom[memberId] ?? "").trim();
    const parsed = text === "" ? { ok: true as const, value: 0 } : parseShare(text);
    if (!parsed.ok) {
      issues.push({ field: `share.${memberId}`, code: "invalid_amount", message: parsed.error });
      continue;
    }
    assigned += parsed.value;
    shares.push({ memberId, shareCents: parsed.value });
  }
  if (!amount.ok) return { shares, label: "Enter an amount to split", issues };
  return { shares, label: remainingText(amount.value - assigned, currency), issues };
}

function percentPlan(
  form: ExpenseFormValue,
  memberIds: string[],
  currency: string,
  amount: ReturnType<typeof parseCents>,
): SharePlan {
  const issues: ValidationIssue[] = [];
  const weights: number[] = [];
  for (const memberId of memberIds) {
    const text = (form.percent[memberId] ?? "").trim();
    if (text === "") {
      weights.push(0);
      continue;
    }
    if (!/^(0|[1-9]\d?|100)$/.test(text)) {
      issues.push({ field: `share.${memberId}`, code: "invalid_percent", message: "Use a whole percent from 0 to 100" });
      weights.push(0);
      continue;
    }
    weights.push(Number(text));
  }
  const percentSum = weights.reduce((sum, weight) => sum + weight, 0);
  if (percentSum !== 100) {
    const gap = 100 - percentSum;
    const label = gap > 0 ? `${gap}% left to assign` : `${-gap}% over the amount`;
    return { shares: [], label, issues };
  }
  if (!amount.ok) return { shares: [], label: "Enter an amount to split", issues };
  const shares = allocateShares(amount.value, memberIds, weights, form.payerId) ?? [];
  return { shares, label: remainingText(0, currency), issues };
}

function parseShare(text: string): { ok: true; value: number } | { ok: false; error: string } {
  if (text === "0" || text === "0.0" || text === "0.00") return { ok: true, value: 0 };
  const parsed = parseCents(text);
  if (!parsed.ok) return parsed;
  return { ok: true, value: parsed.value };
}

export function budgetWarning(spentCents: number, targetCents: number | null): "near" | "over" | null {
  if (targetCents === null || targetCents <= 0) return null;
  if (spentCents >= targetCents) return "over";
  if (spentCents * 100 >= targetCents * 80) return "near";
  return null;
}

export function spentPercent(spentCents: number, targetCents: number): number {
  if (targetCents <= 0) return 0;
  return Math.floor((spentCents * 100) / targetCents);
}

export function totalSpent(expenses: Pick<Expense, "amountCents">[]): number {
  return expenses.reduce((sum, expense) => sum + expense.amountCents, 0);
}

/** Same sentence the budget screen and the recap both show. */
export function totalSpentSentence(cents: number, currency: string): string {
  return `Total spent ${money(cents, currency)}`;
}

/** Same sentence the budget screen and the recap both show. */
export function personSpendSentence(name: string, paidCents: number, owedCents: number, currency: string): string {
  return `${name} paid ${money(paidCents, currency)}, their share is ${money(owedCents, currency)}.`;
}

/** Same title-and-amount line the budget list uses for an expense. */
export function expenseMoneyLabel(title: string, amountCents: number, currency: string): string {
  return `${title} ${money(amountCents, currency)}`;
}

export function personRows(members: Member[], expenses: Expense[]) {
  return members.map((member) => {
    const paidCents = expenses
      .filter((expense) => expense.paidByMemberId === member.id)
      .reduce((sum, expense) => sum + expense.amountCents, 0);
    const owedCents = expenses.reduce((sum, expense) => {
      const share = expense.shares.find((row) => row.memberId === member.id);
      return sum + (share?.shareCents ?? 0);
    }, 0);
    return { member, paidCents, owedCents };
  });
}

export function categoryRows(expenses: Expense[]) {
  const totals = new Map<string, number>();
  for (const expense of expenses) {
    totals.set(expense.category, (totals.get(expense.category) ?? 0) + expense.amountCents);
  }
  return [...totals.entries()]
    .map(([category, amountCents]) => ({ category, amountCents }))
    .sort((a, b) => b.amountCents - a.amountCents || a.category.localeCompare(b.category));
}

export function messageFor(issues: ValidationIssue[], field: string): string | undefined {
  return issues.find((issue) => issue.field === field)?.message;
}
