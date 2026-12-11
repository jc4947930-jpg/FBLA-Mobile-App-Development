import { describe, expect, it } from "vitest";
import {
  conflictSummary,
  dayLabel,
  optionalCost,
  pollWinner,
  tripDays,
} from "./planModel";

describe("plan model", () => {
  it("lists each day of the demo trip", () => {
    expect(tripDays("2027-03-15", "2027-03-17")).toEqual([
      "2027-03-15",
      "2027-03-16",
      "2027-03-17",
    ]);
    expect(dayLabel("2027-03-16")).toBe("Tue 3/16");
    expect(tripDays("2027-03-17", "2027-03-15")).toEqual([]);
  });

  it("names the shared traveler in the banner and hides it when the list is empty", () => {
    const activities = [
      { id: "hike", title: "Pikes Peak hike" },
      { id: "incline", title: "Manitou Incline" },
    ];
    const members = [{ id: "jordan", displayName: "Jordan Lee" }];
    const conflict = {
      activityId: "hike",
      otherActivityId: "incline",
      day: "2027-03-16",
      memberIds: ["jordan"],
      overlapMinutes: 60,
    };
    expect(conflictSummary([conflict], activities, members)).toBe(
      "Jordan Lee is on both Pikes Peak hike and Manitou Incline (60 min)",
    );
    expect(conflictSummary([], activities, members)).toBeNull();
  });

  it("picks a single winner and reports a tie", () => {
    expect(pollWinner(["a", "b"], [])).toBeNull();
    expect(pollWinner(["a", "b"], [{ optionId: "a" }, { optionId: "a" }, { optionId: "b" }])).toBe("a");
    expect(pollWinner(["a", "b"], [{ optionId: "a" }, { optionId: "b" }])).toBe("tie");
  });

  it("treats a blank estimate as unset and zero as zero cents", () => {
    expect(optionalCost("")).toEqual({ ok: true, value: null });
    expect(optionalCost("0")).toEqual({ ok: true, value: 0 });
    expect(optionalCost("15.00")).toEqual({ ok: true, value: 1500 });
    expect(optionalCost("1.234").ok).toBe(false);
  });
});
