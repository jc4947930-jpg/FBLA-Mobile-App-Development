import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FeedSnapshot } from "../../../services/feed";
import { createFeedPost, loadFeed } from "../../../services/feed";
import { isTauriRuntime } from "../../../services/runtime";
import { FeedScreen } from "./FeedScreen";

vi.mock("../../../services/runtime", () => ({
  isTauriRuntime: vi.fn(() => true),
}));

vi.mock("../../../services/feed", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../services/feed")>();
  return { ...actual, loadFeed: vi.fn(), createFeedPost: vi.fn(), deleteFeedPost: vi.fn() };
});

const tripId = "00000000-0000-4000-8000-000000000001";
const alexId = "00000000-0000-4000-8000-000000000002";
const meta = {
  createdAt: "2026-12-10T12:00:00.000Z",
  updatedAt: "2026-12-10T12:00:00.000Z",
  deletedAt: null,
  dirty: true,
};

function snapshot(role: "organizer" | "traveler", posts: FeedSnapshot["posts"]): FeedSnapshot {
  return {
    trip: {
      id: tripId,
      name: "Colorado Spring Break",
      destination: "Colorado Springs, CO",
      startDate: "2027-03-15",
      endDate: "2027-03-17",
      currency: "USD",
      status: "planning",
      inviteCode: "PEAK27",
      coverEmoji: "⛰️",
      budgetTargetCents: null,
      ...meta,
    },
    members: [
      { id: alexId, tripId, displayName: "Alex", role, colorToken: "teal", isMe: true, ...meta },
    ],
    posts,
  };
}

function renderFeed() {
  render(
    <MemoryRouter initialEntries={[`/trips/${tripId}/feed`]}>
      <Routes>
        <Route path="/trips/:tripId/feed" element={<FeedScreen />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("FeedScreen", () => {
  beforeEach(() => {
    vi.mocked(isTauriRuntime).mockReturnValue(true);
    vi.mocked(loadFeed).mockReset();
    vi.mocked(createFeedPost).mockReset();
  });

  it("shows an empty state", async () => {
    vi.mocked(loadFeed).mockResolvedValue({ ok: true, value: snapshot("organizer", []) });
    renderFeed();
    expect(
      await screen.findByText("No posts yet. Post an update so the group knows where you are."),
    ).toBeInTheDocument();
  });

  it("posts a quick update and keeps the announcement toggle for the organizer", async () => {
    vi.mocked(loadFeed).mockResolvedValue({
      ok: true,
      value: snapshot("organizer", [
        {
          id: "post-1",
          tripId,
          authorMemberId: alexId,
          kind: "announcement",
          body: "Hostel is booked.",
          ...meta,
        },
      ]),
    });
    vi.mocked(createFeedPost).mockResolvedValue({
      ok: true,
      value: {
        id: "post-2",
        tripId,
        authorMemberId: alexId,
        kind: "update",
        body: "Running 10 min late",
        ...meta,
      },
    });
    renderFeed();
    expect(await screen.findByText("Announcement · Alex")).toBeInTheDocument();
    expect(screen.getByText("Hostel is booked.")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Announcement" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Running 10 min late" }));
    expect(createFeedPost).toHaveBeenCalledWith(
      expect.objectContaining({ body: "Running 10 min late", kind: "update", authorMemberId: alexId }),
    );
  });

  it("hides the announcement toggle for a traveler", async () => {
    vi.mocked(loadFeed).mockResolvedValue({ ok: true, value: snapshot("traveler", []) });
    renderFeed();
    expect(await screen.findByRole("button", { name: "At the meeting spot" })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "Announcement" })).not.toBeInTheDocument();
  });

  it("shows a load error", async () => {
    vi.mocked(loadFeed).mockResolvedValue({ ok: false, error: "Could not load the feed." });
    renderFeed();
    expect(await screen.findByText("Could not load the feed.")).toBeInTheDocument();
  });
});
