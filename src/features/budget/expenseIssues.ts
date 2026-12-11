import type { ExpenseCheck, SplitMode, ValidationIssue } from "../../domain";
import { parseCents } from "../../lib/money";
import { validateExpense } from "../../services/budget";
import { parseExpenseForm } from "./schema";

/** Zod first. A field keeps the syntax message when Rust repeats it. */
export async function expenseIssues(
  input: ExpenseCheck & {
    title: string;
    amount: string;
    currency: string;
    expenseDate: string;
    category: string;
    splitMode: SplitMode;
  },
): Promise<ValidationIssue[]> {
  const syntax = parseExpenseForm({
    title: input.title,
    amount: input.amount,
    currency: input.currency,
    expenseDate: input.expenseDate,
    category: input.category,
    splitMode: input.splitMode,
  });
  const syntaxIssues = syntax.ok ? [] : syntax.error;
  const cents = parseCents(input.amount);
  if (!cents.ok) return syntaxIssues;
  const semantic = await validateExpense({
    amountCents: cents.value,
    paidByMemberId: input.paidByMemberId,
    memberIds: input.memberIds,
    shares: input.shares,
  });
  const seen = new Set(syntaxIssues.map((issue) => issue.field));
  const extra = semantic.ok ? [] : semantic.error.filter((issue) => !seen.has(issue.field));
  return [...syntaxIssues, ...extra];
}
