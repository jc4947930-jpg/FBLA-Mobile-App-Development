import { describe, expect, it } from "vitest";
import type { Activity } from "../../domain";
import {
  attendeeLine,
  localDayIso,
  reminderBlock,
  reminderInstant,
  timeUntilLabel,
  todaysActivities,
  upNext,
} from "./todayModel";

const meta = {
  createdAt: "2027-03-01T00:00:00.000Z",
  updatedAt: "2027-03-01T00:00:00.000Z",
  deletedAt: null,
  dirty: false,
};

function activity(patch: Partial<Activity> & Pick<Activity, "id" | "title" | "startTime" | "endTime">): Activity {
  return {
    tripId: "trip",
    day: "2027-03-15",
    location: "Garden of the Gods",
    notes: "",
    estCostCents: null,
    createdBy: "alex",
    attendeeIds: ["alex", "sam"],
    ...meta,
    ...patch,
  };
}

const walk = activity({ id: "walk", title: "Walk", startTime: "09:00", endTime: "11:00" });
const lunch = activity({ id: "lunch", title: "Lunch", startTime: "12:00", endTime: "13:00", location: "Manitou" });
const tomorrow = activity({
  id: "later",
  title: "Falls",
  day: "2027-03-16",
  startTime: "09:00",
  endTime: "11:00",
});

describe("today", () => {
  const morning = new Date(2027, 2, 15, 10, 0, 0);

  it("keeps today's timeline in time order and leaves other days out", () => {
    const today = todaysActivities([lunch, tomorrow, walk], localDayIso(morning));
    expect(today.map((item) => item.title)).toEqual(["Walk", "Lunch"]);
    expect(localDayIso(morning)).toBe("2027-03-15");
  });

  it("picks the activity that has not ended and says how long until it", () => {
    const today = todaysActivities([lunch, walk], "2027-03-15");
    const next = upNext(today, morning);
    expect(next?.title).toBe("Walk");
    expect(timeUntilLabel(walk, morning)).toBe("Happening now");
    expect(timeUntilLabel(lunch, morning)).toBe("in 2 hours");
    expect(upNext(today, new Date(2027, 2, 15, 11, 30, 0))?.title).toBe("Lunch");
  });

  it("schedules a reminder 30 minutes before start, and skips one that would be in the past", () => {
    expect(reminderInstant(lunch, morning)).toEqual(new Date(2027, 2, 15, 11, 30, 0));
    expect(reminderInstant(lunch, new Date(2027, 2, 15, 11, 40, 0))).toBeNull();
    expect(reminderBlock(lunch, new Date(2027, 2, 15, 11, 40, 0))).toMatch(/under 30 minutes/);
    expect(reminderBlock(null, morning)).toMatch(/no reminder/);
    expect(reminderBlock(walk, morning)).toMatch(/already started/);
  });

  it("names attendees in roster order", () => {
    const line = attendeeLine(
      ["sam", "alex"],
      [
        { id: "alex", displayName: "Alex" },
        { id: "sam", displayName: "Sam" },
      ],
    );
    expect(line).toBe("Alex, Sam");
    expect(attendeeLine([], [])).toBe("No one is marked as going");
  });
});
