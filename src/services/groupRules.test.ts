import { describe, expect, it } from "vitest";
import type { Activity, ChecklistItem, FeedPost, VaultItem } from "../domain";
import { assigneeIssue, checklistPercent, mineOnly } from "./checklist";
import { QUICK_UPDATES, announcementIssue, relativeTime } from "./feed";
import { searchTrip } from "./search";
import { organizerVaultIssue, visibleVault } from "./vault";

const meta = {
  createdAt: "2026-12-10T12:00:00.000Z",
  updatedAt: "2026-12-10T12:00:00.000Z",
  deletedAt: null,
  dirty: true,
};
const tripId = "00000000-0000-4000-8000-000000000001";
const alexId = "00000000-0000-4000-8000-000000000002";
const samId = "00000000-0000-4000-8000-000000000003";

function activity(title: string, location: string, notes = ""): Activity {
  return {
    id: title,
    tripId,
    day: "2027-03-15",
    startTime: "10:00",
    endTime: "12:00",
    title,
    location,
    notes,
    estCostCents: null,
    createdBy: alexId,
    attendeeIds: [],
    ...meta,
  };
}

function item(id: string, text: string, assigneeMemberId: string | null): ChecklistItem {
  return { id, tripId, text, group: "packing", assigneeMemberId, done: false, ...meta };
}

function post(id: string, body: string): FeedPost {
  return { id, tripId, authorMemberId: alexId, kind: "update", body, ...meta };
}

function vault(id: string, label: string, body: string, visibility: "all" | "organizer"): VaultItem {
  return { id, tripId, label, bodyEncrypted: body, visibility, ...meta };
}

const activities = [activity("Pikes Peak", "Manitou", "reservation")];
const checklist = [item("jacket", "Jacket", alexId), item("shoes", "Hiking shoes", samId)];
const posts = [post("late", "Running 10 min late")];
const vaultItems = [
  vault("hostel", "Hostel confirmation", "PEAK-2048", "all"),
  vault("cabin", "Cabin address", "12 Ruxton Ave", "organizer"),
];

describe("checklist, feed, vault, and search rules", () => {
  it("rounds checklist progress and keeps a zero list at 0%", () => {
    expect(checklistPercent(1, 3)).toBe(33);
    expect(checklistPercent(2, 3)).toBe(67);
    expect(checklistPercent(0, 0)).toBe(0);
    expect(mineOnly(checklist, alexId).map((row) => row.text)).toEqual(["Jacket"]);
    expect(assigneeIssue(samId, [alexId])).toBe("Choose a person on this trip");
    expect(assigneeIssue(null, [alexId])).toBeNull();
  });

  it("uses a relative time and blocks traveler announcements", () => {
    expect(relativeTime("2026-12-10T12:00:00.000Z", new Date("2026-12-10T12:10:00.000Z"))).toBe(
      "10 minutes ago",
    );
    expect(QUICK_UPDATES).toEqual(["Running 10 min late", "At the meeting spot"]);
    expect(announcementIssue("announcement", "traveler")).toBe("Only an organizer can post an announcement");
    expect(announcementIssue("announcement", "organizer")).toBeNull();
    expect(announcementIssue("update", "traveler")).toBeNull();
  });

  it("hides organizer vault rows from travelers", () => {
    expect(visibleVault(vaultItems, "traveler").map((row) => row.label)).toEqual(["Hostel confirmation"]);
    expect(visibleVault(vaultItems, "organizer")).toHaveLength(2);
    expect(visibleVault(vaultItems, undefined).map((row) => row.label)).toEqual(["Hostel confirmation"]);
    expect(organizerVaultIssue("organizer", "traveler")).toBe(
      "Only an organizer can hide an item from the group",
    );
    expect(organizerVaultIssue("all", "traveler")).toBeNull();
  });

  it("groups search hits and skips vault text plus organizer-only labels", () => {
    const traveler = searchTrip("peak", "traveler", activities, checklist, posts, vaultItems);
    expect(traveler.activities.map((hit) => hit.label)).toEqual(["Pikes Peak — Manitou"]);
    expect(searchTrip("jacket", "traveler", activities, checklist, posts, vaultItems).checklist).toEqual([
      { id: "jacket", label: "Jacket" },
    ]);
    expect(searchTrip("late", "traveler", activities, checklist, posts, vaultItems).feed).toEqual([
      { id: "late", label: "Running 10 min late" },
    ]);
    expect(searchTrip("hostel", "traveler", activities, checklist, posts, vaultItems).vault).toEqual([
      { id: "hostel", label: "Hostel confirmation" },
    ]);
    expect(searchTrip("PEAK-2048", "organizer", activities, checklist, posts, vaultItems).vault).toEqual([]);
    expect(searchTrip("cabin", "traveler", activities, checklist, posts, vaultItems).vault).toEqual([]);
    expect(searchTrip("cabin", "organizer", activities, checklist, posts, vaultItems).vault).toEqual([
      { id: "cabin", label: "Cabin address" },
    ]);
    expect(searchTrip("reservation", "traveler", activities, checklist, posts, vaultItems).activities).toHaveLength(
      1,
    );
    expect(searchTrip("   ", "traveler", activities, checklist, posts, vaultItems)).toEqual({
      activities: [],
      checklist: [],
      feed: [],
      vault: [],
    });
  });
});
