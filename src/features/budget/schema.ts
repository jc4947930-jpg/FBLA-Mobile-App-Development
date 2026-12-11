import { z } from "zod";
import type { ValidationIssue } from "../../domain";
import { centsSchema, currencySchema, dateSchema, moneyTextSchema, nameSchema } from "../../lib/fields";
import { parseWith } from "../../lib/parse";
import type { Result } from "../../lib/result";

export const expenseFormSchema = z.object({
  title: nameSchema,
  amount: moneyTextSchema,
  currency: currencySchema,
  expenseDate: dateSchema,
  category: nameSchema,
  splitMode: z.enum(["equal", "custom", "percent"]),
});

export const expenseDraftSchema = z.object({
  tripId: z.string().uuid(),
  title: nameSchema,
  amountCents: centsSchema,
  currency: currencySchema,
  paidByMemberId: z.string().uuid(),
  expenseDate: dateSchema,
  category: nameSchema,
  splitMode: z.enum(["equal", "custom", "percent"]),
  shares: z.array(
    z.object({
      memberId: z.string().uuid(),
      shareCents: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
    }),
  ),
});

export function parseExpenseForm(
  input: unknown,
): Result<z.infer<typeof expenseFormSchema>, ValidationIssue[]> {
  return parseWith(expenseFormSchema, input);
}

export function parseExpenseDraft(
  input: unknown,
): Result<z.infer<typeof expenseDraftSchema>, ValidationIssue[]> {
  return parseWith(expenseDraftSchema, input);
}
