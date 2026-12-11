import { describe, expect, it } from "vitest";
import { createSqliteRepositories, type SqlExecutor, type SqlValue } from "./index";

function scripted(selectRows: Array<Record<string, unknown>> = []) {
  const calls: { sql: string; params: SqlValue[] }[] = [];
  const batches: number[] = [];
  const db: SqlExecutor = {
    async execute(sql, params = []) {
      calls.push({ sql, params });
      return { rowsAffected: 1 };
    },
    async select() {
      return selectRows;
    },
    async transact(statements) {
      batches.push(statements.length);
      for (const statement of statements) {
        calls.push({ sql: statement.sql, params: statement.params });
      }
    },
  };
  return { db, calls, batches };
}

function expectStamped(calls: { sql: string }[]) {
  expect(calls.length).toBeGreaterThan(0);
  for (const call of calls) {
    const sql = call.sql.toLowerCase();
    expect(sql).toContain("updated_at");
    expect(sql).toMatch(/dirty = 1|, null, 1\)/);
  }
}

const tripRow: Record<string, unknown> = {
  id: "trip-1",
  name: "Canyon Weekend",
  destination: "Colorado Springs, CO",
  start_date: "2027-03-15",
  end_date: "2027-03-17",
  currency: "USD",
  status: "planning",
  invite_code: "PEAK27",
  cover_emoji: "⛰️",
  created_at: "2027-01-01T00:00:01.000Z",
  updated_at: "2027-01-01T00:00:01.000Z",
  deleted_at: null,
  dirty: 1,
  budget_target_cents: null,
};

describe("sqlite writes", () => {
  it("sets updated_at and dirty on trip insert, update, and delete", async () => {
    const { db, calls } = scripted([tripRow]);
    const repos = createSqliteRepositories(db, () => "2027-01-01T00:00:02.000Z");
    await repos.trips.insert({
      name: "Canyon Weekend",
      destination: "Colorado Springs, CO",
      startDate: "2027-03-15",
      endDate: "2027-03-17",
      currency: "USD",
      status: "planning",
      inviteCode: "PEAK27",
      coverEmoji: "⛰️",
    });
    const updated = await repos.trips.update("trip-1", { name: "Renamed" });
    expect(updated.dirty).toBe(true);
    expect(updated.updatedAt).toBe("2027-01-01T00:00:02.000Z");
    await repos.trips.remove("trip-1");
    expectStamped(calls);
  });

  it("stamps the activity and each attendee", async () => {
    const { db, calls } = scripted();
    const repos = createSqliteRepositories(db, () => "2027-01-01T00:00:02.000Z");
    await repos.activities.insert({
      tripId: "trip-1",
      day: "2027-03-16",
      startTime: "10:00",
      endTime: "12:00",
      title: "Pikes Peak hike",
      location: "Pikes Peak",
      notes: "",
      estCostCents: 1500,
      createdBy: "member-1",
      attendeeIds: ["member-1", "member-2"],
    });
    expect(calls).toHaveLength(4);
    expectStamped(calls);
  });

  it("stamps the expense and each share", async () => {
    const { db, calls, batches } = scripted();
    const repos = createSqliteRepositories(db, () => "2027-01-01T00:00:02.000Z");
    await repos.expenses.insert({
      tripId: "trip-1",
      title: "Lunch",
      amountCents: 2000,
      currency: "USD",
      paidByMemberId: "member-1",
      expenseDate: "2027-03-15",
      category: "Food",
      splitMode: "equal",
      shares: [
        { memberId: "member-1", shareCents: 1000 },
        { memberId: "member-2", shareCents: 1000 },
      ],
    });
    expect(calls.length).toBeGreaterThanOrEqual(3);
    expect(batches).toEqual([4]);
    expectStamped(calls);
  });
});
