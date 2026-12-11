import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ChecklistSnapshot } from "../../../services/checklist";
import { loadChecklist } from "../../../services/checklist";
import { isTauriRuntime } from "../../../services/runtime";
import { ChecklistScreen } from "./ChecklistScreen";

vi.mock("../../../services/runtime", () => ({
  isTauriRuntime: vi.fn(() => true),
}));

vi.mock("../../../services/checklist", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../services/checklist")>();
  return {
    ...actual,
    loadChecklist: vi.fn(),
    createChecklistItem: vi.fn(),
    updateChecklistItem: vi.fn(),
    deleteChecklistItem: vi.fn(),
  };
});

const tripId = "00000000-0000-4000-8000-000000000001";
const alexId = "00000000-0000-4000-8000-000000000002";
const samId = "00000000-0000-4000-8000-000000000003";
const meta = {
  createdAt: "2026-12-10T12:00:00.000Z",
  updatedAt: "2026-12-10T12:00:00.000Z",
  deletedAt: null,
  dirty: true,
};

function snapshot(items: ChecklistSnapshot["items"]): ChecklistSnapshot {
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
      { id: alexId, tripId, displayName: "Alex", role: "organizer", colorToken: "teal", isMe: true, ...meta },
      { id: samId, tripId, displayName: "Sam", role: "traveler", colorToken: "amber", isMe: false, ...meta },
    ],
    items,
  };
}

function renderChecklist() {
  render(
    <MemoryRouter initialEntries={[`/trips/${tripId}/checklist`]}>
      <Routes>
        <Route path="/trips/:tripId/checklist" element={<ChecklistScreen />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ChecklistScreen", () => {
  beforeEach(() => {
    vi.mocked(isTauriRuntime).mockReturnValue(true);
    vi.mocked(loadChecklist).mockReset();
  });

  it("shows an empty state and a 0% ring", async () => {
    vi.mocked(loadChecklist).mockResolvedValue({ ok: true, value: snapshot([]) });
    renderChecklist();
    expect(await screen.findByText("Nothing to pack or do yet. Add the first item below.")).toBeInTheDocument();
    expect(screen.getByText("0 of 0 done (0%)")).toBeInTheDocument();
  });

  it("shows the percent in text and the Mine filter", async () => {
    vi.mocked(loadChecklist).mockResolvedValue({
      ok: true,
      value: snapshot([
        {
          id: "jacket",
          tripId,
          text: "Jacket",
          group: "packing",
          assigneeMemberId: alexId,
          done: false,
          ...meta,
        },
        {
          id: "hostel",
          tripId,
          text: "Book the hostel",
          group: "todo",
          assigneeMemberId: samId,
          done: true,
          ...meta,
        },
      ]),
    });
    renderChecklist();
    expect(await screen.findByText("1 of 2 done (50%)")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
    fireEvent.click(screen.getByRole("button", { name: "Mine" }));
    expect(screen.getByText("Showing items assigned to you.")).toBeInTheDocument();
    expect(screen.getByText("Jacket")).toBeInTheDocument();
    expect(screen.queryByText("Book the hostel")).not.toBeInTheDocument();
  });

  it("shows a load error", async () => {
    vi.mocked(loadChecklist).mockResolvedValue({ ok: false, error: "Could not load the checklist." });
    renderChecklist();
    expect(await screen.findByText("Could not load the checklist.")).toBeInTheDocument();
  });
});
