import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isTauriRuntime } from "../../../services/runtime";
import type { SearchSnapshot } from "../../../services/search";
import { loadSearch } from "../../../services/search";
import { SearchScreen } from "./SearchScreen";

vi.mock("../../../services/runtime", () => ({
  isTauriRuntime: vi.fn(() => true),
}));

vi.mock("../../../services/search", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../services/search")>();
  return { ...actual, loadSearch: vi.fn() };
});

const tripId = "00000000-0000-4000-8000-000000000001";
const alexId = "00000000-0000-4000-8000-000000000002";
const meta = {
  createdAt: "2026-12-10T12:00:00.000Z",
  updatedAt: "2026-12-10T12:00:00.000Z",
  deletedAt: null,
  dirty: true,
};

function snapshot(): SearchSnapshot {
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
    role: "traveler",
    activities: [
      {
        id: "hike",
        tripId,
        day: "2027-03-15",
        startTime: "10:00",
        endTime: "12:00",
        title: "Pikes Peak",
        location: "Manitou",
        notes: "",
        estCostCents: null,
        createdBy: alexId,
        attendeeIds: [],
        ...meta,
      },
    ],
    checklist: [
      { id: "jacket", tripId, text: "Jacket", group: "packing", assigneeMemberId: null, done: false, ...meta },
    ],
    posts: [{ id: "late", tripId, authorMemberId: alexId, kind: "update", body: "Running 10 min late", ...meta }],
    vault: [
      { id: "hostel", tripId, label: "Hostel confirmation", bodyEncrypted: "PEAK-2048", visibility: "all", ...meta },
      {
        id: "cabin",
        tripId,
        label: "Cabin address",
        bodyEncrypted: "12 Ruxton Ave",
        visibility: "organizer",
        ...meta,
      },
    ],
  };
}

function renderSearch() {
  render(
    <MemoryRouter initialEntries={[`/trips/${tripId}/search`]}>
      <Routes>
        <Route path="/trips/:tripId/search" element={<SearchScreen />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("SearchScreen", () => {
  beforeEach(() => {
    vi.mocked(isTauriRuntime).mockReturnValue(true);
    vi.mocked(loadSearch).mockReset();
  });

  it("explains the empty search", async () => {
    vi.mocked(loadSearch).mockResolvedValue({ ok: true, value: snapshot() });
    renderSearch();
    expect(
      await screen.findByText("Type a word to search activities, the checklist, the feed, and vault labels."),
    ).toBeInTheDocument();
  });

  it("groups matches and leaves vault text and organizer labels out", async () => {
    vi.mocked(loadSearch).mockResolvedValue({ ok: true, value: snapshot() });
    renderSearch();
    fireEvent.change(await screen.findByLabelText("Search this trip"), { target: { value: "hostel" } });
    expect(screen.getByRole("heading", { name: "Vault" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Activities" })).toBeInTheDocument();
    expect(screen.getByText("Hostel confirmation")).toBeInTheDocument();
    expect(screen.queryByText("PEAK-2048")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search this trip"), { target: { value: "cabin" } });
    expect(screen.queryByText("Cabin address")).not.toBeInTheDocument();
    expect(screen.getByText("No matches.")).toBeInTheDocument();
  });

  it("shows a load error", async () => {
    vi.mocked(loadSearch).mockResolvedValue({ ok: false, error: "Could not search this trip." });
    renderSearch();
    expect(await screen.findByText("Could not search this trip.")).toBeInTheDocument();
  });
});
