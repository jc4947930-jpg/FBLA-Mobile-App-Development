import { describe, expect, it } from "vitest";
import { findConflicts, localActivityIssues, mapsSearchUrl, openInMaps } from "./itinerary";

describe("itinerary services", () => {
  it("builds a geo search URL without an API key", () => {
    expect(mapsSearchUrl("Pikes Peak")).toBe("geo:0,0?q=Pikes%20Peak");
  });

  it("refuses maps and conflict checks outside the phone", async () => {
    const maps = await openInMaps("Pikes Peak");
    const conflicts = await findConflicts([], []);
    expect(maps.ok).toBe(false);
    expect(conflicts.ok).toBe(false);
  });

  it("matches the Rust messages for a day outside the trip", () => {
    const issues = localActivityIssues({
      day: "2027-03-14",
      startTime: "15:00",
      endTime: "10:00",
      tripStart: "2027-03-15",
      tripEnd: "2027-03-17",
    });
    expect(issues.map((issue) => issue.field)).toEqual(["endTime", "day"]);
    expect(issues[1]?.message).toBe("Pick a day from 2027-03-15 to 2027-03-17");
  });
});
