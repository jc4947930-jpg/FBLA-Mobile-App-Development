import { describe, expect, it } from "vitest";
import type { ActivityDraft } from "../../domain";
import { END_NOT_AFTER_START } from "../../services/itinerary";
import { activityIssues } from "./activityIssues";

const trip = { startDate: "2027-03-15", endDate: "2027-03-17" };

function draft(patch: Partial<ActivityDraft> = {}): ActivityDraft {
  return {
    tripId: "00000000-0000-4000-8000-000000000001",
    day: "2027-03-16",
    startTime: "10:00",
    endTime: "12:00",
    title: "Hike",
    location: "Pikes Peak",
    notes: "",
    estCostCents: null,
    createdBy: "00000000-0000-4000-8000-000000000002",
    attendeeIds: [],
    ...patch,
  };
}

describe("activity issues", () => {
  it("keeps the clock format message on the start field", async () => {
    const issues = await activityIssues(draft({ startTime: "25:00" }), trip);
    const start = issues.filter((issue) => issue.field === "startTime");
    expect(start).toHaveLength(1);
    expect(start[0]?.message).toBe("Use HH:mm");
  });

  it("puts an end-before-start error on the end field", async () => {
    const issues = await activityIssues(draft({ startTime: "15:00", endTime: "10:00" }), trip);
    expect(issues).toEqual([
      { field: "endTime", code: "not_after_start", message: END_NOT_AFTER_START },
    ]);
  });

  it("puts an outside day on the day field", async () => {
    const issues = await activityIssues(draft({ day: "2027-03-14" }), trip);
    expect(issues.map((issue) => issue.field)).toEqual(["day"]);
    expect(issues[0]?.message).toBe("Pick a day from 2027-03-15 to 2027-03-17");
  });
});
