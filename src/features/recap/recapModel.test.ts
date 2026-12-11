import { describe, expect, it } from "vitest";
import type { Expense, ExpenseShare, Member } from "../../domain";
import { expenseMoneyLabel, personRows, personSpendSentence, totalSpent, totalSpentSentence } from "../budget/budgetModel";
import type { TripDump } from "../../services/recap";
import { countLabel, exportFilename, itineraryText, recapStats, tripJson } from "./recapModel";

const meta = {
  createdAt: "2027-03-01T00:00:00.000Z",
  updatedAt: "2027-03-01T00:00:00.000Z",
  deletedAt: null,
  dirty: false,
};

function member(id: string, displayName: string): Member {
  return {
    id,
    tripId: "trip",
    displayName,
    role: "traveler",
    colorToken: "teal",
    isMe: id === "a",
    ...meta,
  };
}

function share(memberId: string, shareCents: number): ExpenseShare {
  return { expenseId: "e", memberId, shareCents, ...meta };
}

function expense(
  id: string,
  title: string,
  amountCents: number,
  paidByMemberId: string,
  shares: ExpenseShare[],
): Expense {
  return {
    id,
    tripId: "trip",
    title,
    amountCents,
    currency: "USD",
    paidByMemberId,
    expenseDate: "2027-03-15",
    category: "Food",
    splitMode: "custom",
    shares,
    ...meta,
  };
}

const members = [member("a", "Alex"), member("b", "Sam"), member("c", "Jordan")];

describe("recap stats", () => {
  const expenses = [
    expense("1", "Lunch", 100, "a", [share("a", 34), share("b", 33), share("c", 33)]),
    expense("2", "Zoo", 500, "b", [share("a", 0), share("b", 250), share("c", 250)]),
    expense("3", "Museum", 500, "c", [share("a", 500), share("b", 0), share("c", 0)]),
  ];

  it("matches the budget screen total and each person's paid and share amounts", () => {
    const stats = recapStats({
      trip: { startDate: "2027-03-15", endDate: "2027-03-17", currency: "USD" },
      members,
      activities: [{ id: "walk" }, { id: "lunch" }],
      expenses,
      checklist: [{ done: true }, { done: false }, { done: true }],
    });
    const rows = personRows(members, expenses);
    expect(stats.totalSpentCents).toBe(totalSpent(expenses));
    expect(stats.totalSpentLabel).toBe(totalSpentSentence(totalSpent(expenses), "USD"));
    expect(stats.totalSpentLabel).toBe("Total spent USD 11.00");
    expect(stats.people.map((person) => [person.paidCents, person.owedCents])).toEqual(
      rows.map((row) => [row.paidCents, row.owedCents]),
    );
    expect(stats.people.map((person) => person.line)).toEqual(
      rows.map((row) => personSpendSentence(row.member.displayName, row.paidCents, row.owedCents, "USD")),
    );
    expect(stats.people[0]?.line).toBe("Alex paid USD 1.00, their share is USD 5.34.");
    expect(stats.biggest?.label).toBe(expenseMoneyLabel("Museum", 500, "USD"));
    expect(stats.biggest?.amountCents).toBe(500);
    expect(stats.dayCount).toBe(3);
    expect(stats.activityCount).toBe(2);
    expect(countLabel(stats.dayCount, "day", "days")).toBe("3 days");
    expect(stats.checklistLabel).toBe("2 of 3 checklist items done");
  });

  it("writes a plain itinerary and a JSON dump of the same trip", () => {
    const text = itineraryText(
      { name: "Colorado Spring Break", destination: "Colorado Springs", startDate: "2027-03-15", endDate: "2027-03-16" },
      members,
      [
        {
          ...expense("x", "unused", 1, "a", []),
          day: "2027-03-16",
          startTime: "09:00",
          endTime: "11:00",
          title: "Falls",
          location: "Seven Falls",
          notes: "",
          estCostCents: null,
          createdBy: "a",
          attendeeIds: ["b"],
        },
      ],
    );
    expect(text).toContain("Colorado Spring Break");
    expect(text).toContain("Tue 3/16");
    expect(text).toContain("09:00–11:00 Falls");
    expect(text).toContain("Location: Seven Falls");
    expect(text).toContain("With: Sam");
    const dump = {
      trip: { name: "Colorado Spring Break" },
      members,
      activities: [],
      expenses,
      settlements: [],
      checklist: [],
      feed: [],
      polls: [],
    } as unknown as TripDump;
    const parsed = JSON.parse(tripJson(dump)) as { expenses: Expense[]; trip: { name: string } };
    expect(parsed.trip.name).toBe("Colorado Spring Break");
    expect(parsed.expenses.reduce((sum, row) => sum + row.amountCents, 0)).toBe(totalSpent(expenses));
    expect(exportFilename("Colorado Spring Break", "json")).toBe("colorado-spring-break.json");
    expect(exportFilename("Colorado Spring Break", "txt")).toBe("colorado-spring-break-itinerary.txt");
    expect(exportFilename("Colorado Spring Break", "png")).toBe("colorado-spring-break-recap.png");
  });
});
