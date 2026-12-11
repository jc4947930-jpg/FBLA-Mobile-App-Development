import { describe, expect, it } from "vitest";
import { localExpenseIssues } from "../../services/budget";
import { allocateShares, budgetWarning, planShares, type ExpenseFormValue } from "./budgetModel";

const members = ["a", "b", "c"];

function form(patch: Partial<ExpenseFormValue> = {}): ExpenseFormValue {
  return {
    title: "Lunch",
    amount: "1.00",
    payerId: "a",
    expenseDate: "2027-03-15",
    category: "Food",
    splitMode: "equal",
    custom: { a: "", b: "", c: "" },
    percent: { a: "", b: "", c: "" },
    ...patch,
  };
}

describe("budget splits", () => {
  it("gives leftover cents to the payer", () => {
    expect(allocateShares(100, members, [1, 1, 1], "a")).toEqual([
      { memberId: "a", shareCents: 34 },
      { memberId: "b", shareCents: 33 },
      { memberId: "c", shareCents: 33 },
    ]);
    expect(allocateShares(100, members, [1, 1, 1], "b")?.[1]).toEqual({ memberId: "b", shareCents: 34 });
  });

  it("shows how much custom money is still unassigned", () => {
    const plan = planShares(
      form({ splitMode: "custom", amount: "10.00", custom: { a: "4.00", b: "1.00", c: "" } }),
      members,
      "USD",
    );
    expect(plan.label).toBe("USD 5.00 left to assign");
    expect(plan.shares.reduce((sum, share) => sum + share.shareCents, 0)).toBe(500);
  });

  it("turns percents into cents and puts the remainder on the payer", () => {
    const plan = planShares(
      form({ splitMode: "percent", amount: "0.10", percent: { a: "50", b: "50", c: "0" } }),
      members,
      "USD",
    );
    expect(plan.shares).toEqual([
      { memberId: "a", shareCents: 5 },
      { memberId: "b", shareCents: 5 },
      { memberId: "c", shareCents: 0 },
    ]);
    expect(plan.label).toBe("USD 0.00 left to assign");
    const gap = planShares(form({ splitMode: "percent", percent: { a: "40", b: "40", c: "" } }), members, "USD");
    expect(gap.label).toBe("20% left to assign");
  });

  it("warns at 80 percent and at the full budget", () => {
    expect(budgetWarning(799, 1000)).toBeNull();
    expect(budgetWarning(800, 1000)).toBe("near");
    expect(budgetWarning(999, 1000)).toBe("near");
    expect(budgetWarning(1000, 1000)).toBe("over");
    expect(budgetWarning(50, null)).toBeNull();
  });

  it("rejects a share list that misses the amount by one cent", () => {
    const issues = localExpenseIssues({
      amountCents: 100,
      paidByMemberId: "a",
      memberIds: members,
      shares: [
        { memberId: "a", shareCents: 40 },
        { memberId: "b", shareCents: 59 },
      ],
    });
    expect(issues.map((issue) => issue.code)).toEqual(["shares_not_exact"]);
    expect(issues[0]?.message).toBe("Shares must add up to the amount exactly");
  });
});
