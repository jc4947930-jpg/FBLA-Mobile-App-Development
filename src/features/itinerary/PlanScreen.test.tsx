import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Poll } from "../../domain";
import type { PlanSnapshot } from "../../services/itinerary";
import { isTauriRuntime } from "../../services/runtime";
import {
  castVote,
  createActivity,
  createPoll,
  deleteActivity,
  END_NOT_AFTER_START,
  loadPlan,
  openInMaps,
  validateActivity,
} from "../../services/itinerary";
import { dayLabel } from "./planModel";
import { PlanScreen } from "./components/PlanScreen";

vi.mock("../../services/runtime", () => ({
  isTauriRuntime: vi.fn(() => true),
}));

vi.mock("../../services/itinerary", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../services/itinerary")>();
  return {
    ...actual,
    loadPlan: vi.fn(),
    createActivity: vi.fn(),
    updateActivity: vi.fn(),
    deleteActivity: vi.fn(),
    createPoll: vi.fn(),
    castVote: vi.fn(),
    openInMaps: vi.fn(),
    validateActivity: vi.fn(),
  };
});

const tripId = "00000000-0000-4000-8000-000000000001";
const alexId = "00000000-0000-4000-8000-000000000002";
const jordanId = "00000000-0000-4000-8000-000000000003";
const hikeId = "00000000-0000-4000-8000-000000000004";
const inclineId = "00000000-0000-4000-8000-000000000005";
const meta = {
  createdAt: "2027-03-01T00:00:00.000Z",
  updatedAt: "2027-03-01T00:00:00.000Z",
  deletedAt: null,
  dirty: true,
};

function plan(patch: Partial<PlanSnapshot> = {}): PlanSnapshot {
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
      {
        id: alexId,
        tripId,
        displayName: "Alex Rivera",
        role: "organizer",
        colorToken: "teal",
        isMe: true,
        ...meta,
      },
      {
        id: jordanId,
        tripId,
        displayName: "Jordan Lee",
        role: "traveler",
        colorToken: "violet",
        isMe: false,
        ...meta,
      },
    ],
    activities: [
      {
        id: hikeId,
        tripId,
        day: "2027-03-16",
        startTime: "10:00",
        endTime: "12:00",
        title: "Pikes Peak hike",
        location: "Pikes Peak",
        notes: "",
        estCostCents: 1500,
        createdBy: jordanId,
        attendeeIds: [jordanId],
        ...meta,
      },
      {
        id: inclineId,
        tripId,
        day: "2027-03-16",
        startTime: "11:00",
        endTime: "12:30",
        title: "Manitou Incline",
        location: "Manitou Incline",
        notes: "",
        estCostCents: null,
        createdBy: jordanId,
        attendeeIds: [jordanId, alexId],
        ...meta,
      },
    ],
    polls: [],
    conflicts: [
      {
        activityId: hikeId,
        otherActivityId: inclineId,
        day: "2027-03-16",
        memberIds: [jordanId],
        overlapMinutes: 60,
      },
    ],
    ...patch,
  };
}

function renderPlan(): void {
  render(
    <MemoryRouter initialEntries={[`/trips/${tripId}/plan`]}>
      <Routes>
        <Route path="/trips/:tripId/plan" element={<PlanScreen />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("PlanScreen", () => {
  beforeEach(() => {
    vi.mocked(isTauriRuntime).mockReturnValue(true);
    vi.mocked(loadPlan).mockReset();
    vi.mocked(loadPlan).mockResolvedValue({ ok: true, value: plan() });
    vi.mocked(validateActivity).mockReset();
    vi.mocked(validateActivity).mockResolvedValue({ ok: true, value: undefined });
    vi.mocked(deleteActivity).mockReset();
    vi.mocked(createActivity).mockReset();
    vi.mocked(createPoll).mockReset();
    vi.mocked(castVote).mockReset();
    vi.mocked(openInMaps).mockReset();
  });

  it("asks for the phone when the app is not running", async () => {
    vi.mocked(isTauriRuntime).mockReturnValue(false);
    renderPlan();
    expect(await screen.findByText("Open Tagalong on the phone to open this plan.")).toBeInTheDocument();
  });

  it("shows the one demo conflict, opens Maps, and clears the banner when it is resolved", async () => {
    vi.mocked(openInMaps).mockResolvedValue({ ok: true, value: undefined });
    vi.mocked(deleteActivity).mockResolvedValue({ ok: true, value: undefined });
    renderPlan();
    expect(await screen.findByText(/Jordan Lee is on both Pikes Peak hike/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: dayLabel("2027-03-16") }));
    expect(screen.getByText(/Conflict: overlaps Manitou Incline for Jordan Lee/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open Pikes Peak in Maps" }));
    expect(openInMaps).toHaveBeenCalledWith("Pikes Peak");
    vi.mocked(loadPlan).mockResolvedValue({
      ok: true,
      value: plan({ activities: [], conflicts: [] }),
    });
    fireEvent.click(screen.getByRole("button", { name: "Delete Pikes Peak hike" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete Pikes Peak hike" }));
    await waitFor(() => {
      expect(screen.queryByText(/Jordan Lee is on both/)).not.toBeInTheDocument();
    });
  });

  it("shows a semantic error beside the end time", async () => {
    vi.mocked(validateActivity).mockResolvedValue({
      ok: false,
      error: [
        { field: "endTime", code: "not_after_start", message: END_NOT_AFTER_START },
        { field: "day", code: "outside_trip", message: "Pick a day from 2027-03-15 to 2027-03-17" },
      ],
    });
    renderPlan();
    await screen.findByRole("heading", { name: "Colorado Spring Break" });
    fireEvent.click(screen.getByRole("button", { name: "Add activity" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Lunch" } });
    fireEvent.change(screen.getByLabelText("Start"), { target: { value: "15:00" } });
    fireEvent.change(screen.getByLabelText("End"), { target: { value: "10:00" } });
    fireEvent.change(screen.getByLabelText("Location"), { target: { value: "Town" } });
    fireEvent.click(screen.getByRole("button", { name: "Save activity" }));
    expect(await screen.findByText(END_NOT_AFTER_START)).toBeInTheDocument();
    expect(screen.getByText("Pick a day from 2027-03-15 to 2027-03-17")).toBeInTheDocument();
    expect(document.getElementById("activity-end-error")).toHaveTextContent(END_NOT_AFTER_START);
    expect(document.getElementById("activity-day-error")).toHaveTextContent(
      "Pick a day from 2027-03-15 to 2027-03-17",
    );
    expect(createActivity).not.toHaveBeenCalled();
  });

  it("updates a poll as soon as someone votes and starts an activity from the winner", async () => {
    const poll: Poll = {
      id: "00000000-0000-4000-8000-000000000006",
      tripId,
      question: "Where should we eat Friday?",
      closesAt: null,
      createdBy: alexId,
      options: [
        {
          id: "00000000-0000-4000-8000-000000000007",
          pollId: "00000000-0000-4000-8000-000000000006",
          label: "Pizza",
          activityDraftJson: null,
          ...meta,
        },
        {
          id: "00000000-0000-4000-8000-000000000008",
          pollId: "00000000-0000-4000-8000-000000000006",
          label: "Tacos",
          activityDraftJson: null,
          ...meta,
        },
      ],
      votes: [],
      ...meta,
    };
    vi.mocked(loadPlan).mockResolvedValue({ ok: true, value: plan({ polls: [poll], conflicts: [] }) });
    vi.mocked(castVote).mockResolvedValue({
      ok: true,
      value: {
        pollId: poll.id,
        optionId: poll.options[0]?.id ?? "",
        memberId: alexId,
        ...meta,
      },
    });
    renderPlan();
    await screen.findByText("No votes yet.");
    expect(screen.queryByRole("button", { name: "Turn winner into activity" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Vote for Pizza" }));
    expect(await screen.findByRole("button", { name: "Your vote: Pizza" })).toBeInTheDocument();
    expect(screen.getByText("1 vote")).toBeInTheDocument();
    expect(loadPlan).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Turn winner into activity" }));
    expect(screen.getByLabelText("Title")).toHaveValue("Pizza");
    expect(screen.getByLabelText("Location")).toHaveValue("Pizza");
  });

  it("shows a new poll without reloading the trip", async () => {
    const created: Poll = {
      id: "00000000-0000-4000-8000-000000000009",
      tripId,
      question: "Where should we eat Friday?",
      closesAt: null,
      createdBy: alexId,
      options: [],
      votes: [],
      ...meta,
    };
    vi.mocked(loadPlan).mockResolvedValue({ ok: true, value: plan({ polls: [], activities: [], conflicts: [] }) });
    vi.mocked(createPoll).mockResolvedValue({ ok: true, value: created });
    renderPlan();
    await screen.findByText("No polls yet. Add one to decide as a group.");
    fireEvent.change(screen.getByLabelText("Question"), { target: { value: "Where should we eat Friday?" } });
    fireEvent.change(screen.getByLabelText("Option 1"), { target: { value: "Pizza" } });
    fireEvent.change(screen.getByLabelText("Option 2"), { target: { value: "Tacos" } });
    fireEvent.click(screen.getByRole("button", { name: "Create poll" }));
    expect(await screen.findByRole("heading", { name: "Where should we eat Friday?" })).toBeInTheDocument();
    expect(loadPlan).toHaveBeenCalledTimes(1);
  });
});
