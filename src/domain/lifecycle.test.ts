import { describe, expect, it } from "vitest";
import { advanceLabel, canChangeStatus, nextTripStatus, transitionStatus } from "./lifecycle";

const STATUSES = ["planning", "active", "completed"] as const;
const ALLOWED = new Set(["planning>active", "active>completed"]);

describe("trip status", () => {
  it("allows only the next forward step", () => {
    for (const from of STATUSES) {
      for (const to of STATUSES) {
        const result = transitionStatus(from, to);
        expect(result.ok).toBe(ALLOWED.has(`${from}>${to}`));
        if (result.ok) expect(result.value).toBe(to);
      }
    }
  });

  it("names the button for the next step and stops when the trip is completed", () => {
    expect(nextTripStatus("planning")).toBe("active");
    expect(nextTripStatus("active")).toBe("completed");
    expect(nextTripStatus("completed")).toBeNull();
    expect(advanceLabel("planning")).toBe("Start trip");
    expect(advanceLabel("active")).toBe("Complete trip");
    expect(advanceLabel("completed")).toBeNull();
  });

  it("lets only the organizer on this phone change status", () => {
    expect(canChangeStatus({ role: "organizer", isMe: true })).toBe(true);
    expect(canChangeStatus({ role: "organizer", isMe: false })).toBe(false);
    expect(canChangeStatus({ role: "traveler", isMe: true })).toBe(false);
    expect(canChangeStatus(undefined)).toBe(false);
  });
});
