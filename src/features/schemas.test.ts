import { describe, expect, it } from "vitest";
import { parseExpenseForm } from "./budget/schema";
import { parseActivityForm } from "./itinerary/schema";
import { parseTripForm } from "./trips/schema";
import { parseVaultForm } from "./vault/schema";

describe("form schemas", () => {
  it("accepts a trip and rejects a bad invite code", () => {
    const valid = parseTripForm({
      name: "Colorado Spring Break",
      destination: "Colorado Springs, CO",
      startDate: "2027-03-15",
      endDate: "2027-03-17",
      currency: "USD",
      status: "planning",
      inviteCode: "PEAK27",
      coverEmoji: "⛰️",
    });
    expect(valid.ok).toBe(true);
    const invalid = parseTripForm({
      name: "Colorado Spring Break",
      destination: "Colorado Springs, CO",
      startDate: "2027-02-31",
      endDate: "2027-03-17",
      currency: "USD",
      status: "planning",
      inviteCode: "peak27",
      coverEmoji: "⛰️",
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.map((issue) => issue.field)).toEqual(
        expect.arrayContaining(["startDate", "inviteCode"]),
      );
    }
  });

  it("rejects money with more than two decimals", () => {
    const parsed = parseExpenseForm({
      title: "Lunch",
      amount: "12.345",
      currency: "USD",
      expenseDate: "2027-03-15",
      category: "Food",
      splitMode: "equal",
    });
    expect(parsed.ok).toBe(false);
  });

  it("rejects a bad clock time", () => {
    const parsed = parseActivityForm({
      tripId: "00000000-0000-4000-8000-000000000001",
      day: "2027-03-15",
      startTime: "25:00",
      endTime: "11:00",
      title: "Hike",
      location: "Garden of the Gods",
      notes: "",
      estCostCents: null,
      createdBy: "00000000-0000-4000-8000-000000000002",
      attendeeIds: [],
    });
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.error.some((issue) => issue.field === "startTime")).toBe(true);
    }
  });

  it("accepts a vault label and rejects a blank one", () => {
    const valid = parseVaultForm({
      tripId: "00000000-0000-4000-8000-000000000001",
      label: "Hostel confirmation",
      body: "PEAK-2048",
      visibility: "all",
    });
    expect(valid.ok).toBe(true);
    const invalid = parseVaultForm({
      tripId: "00000000-0000-4000-8000-000000000001",
      label: "  ",
      body: "PEAK-2048",
      visibility: "organizer",
    });
    expect(invalid.ok).toBe(false);
  });
});
