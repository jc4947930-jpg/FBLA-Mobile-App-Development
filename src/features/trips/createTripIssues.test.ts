import { describe, expect, it } from "vitest";
import { END_BEFORE_START } from "../../services/validateTrip";
import { createTripIssues } from "./createTripIssues";
import type { NewTripInput } from "../../services/tripWorkflow";

const INPUT: NewTripInput = {
  name: "Spring Break",
  destination: "Moab",
  startDate: "2027-03-20",
  endDate: "2027-03-10",
  currency: "USD",
  coverEmoji: "🏔️",
  displayName: "Alex",
};

describe("create trip issues", () => {
  it("shows a name error from Zod and a date error from the trip check", async () => {
    const issues = await createTripIssues({ ...INPUT, name: "  " });
    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: "name", message: "Enter a name" }),
        expect.objectContaining({ field: "endDate", message: END_BEFORE_START }),
      ]),
    );
  });

  it("accepts a same-day trip with a name", async () => {
    const issues = await createTripIssues({ ...INPUT, endDate: INPUT.startDate });
    expect(issues).toEqual([]);
  });
});
