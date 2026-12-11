import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BudgetSnapshot } from "../../../services/budget";
import { deleteExpense, loadBudget, markPaid } from "../../../services/budget";
import { isTauriRuntime } from "../../../services/runtime";
import { BudgetScreen } from "./BudgetScreen";

vi.mock("../../../services/runtime", () => ({
  isTauriRuntime: vi.fn(() => true),
}));

vi.mock("../../../services/budget", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../services/budget")>();
  return {
    ...actual,
    loadBudget: vi.fn(),
    createExpense: vi.fn(),
    updateExpense: vi.fn(),
    deleteExpense: vi.fn(),
    markPaid: vi.fn(),
    saveBudgetTarget: vi.fn(),
  };
});

const tripId = "00000000-0000-4000-8000-000000000001";
const alexId = "00000000-0000-4000-8000-000000000002";
const samId = "00000000-0000-4000-8000-000000000003";
const expenseId = "00000000-0000-4000-8000-000000000004";
const meta = {
  createdAt: "2027-03-01T00:00:00.000Z",
  updatedAt: "2027-03-01T00:00:00.000Z",
  deletedAt: null,
  dirty: true,
};

function snapshot(patch: Partial<BudgetSnapshot> = {}): BudgetSnapshot {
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
      budgetTargetCents: 10000,
      ...meta,
    },
    members: [
      { id: alexId, tripId, displayName: "Alex", role: "organizer", colorToken: "teal", isMe: true, ...meta },
      { id: samId, tripId, displayName: "Sam", role: "traveler", colorToken: "amber", isMe: false, ...meta },
    ],
    expenses: [
      {
        id: expenseId,
        tripId,
        title: "Lunch",
        amountCents: 8000,
        currency: "USD",
        paidByMemberId: alexId,
        expenseDate: "2027-03-15",
        category: "Food",
        splitMode: "equal",
        shares: [
          { expenseId, memberId: alexId, shareCents: 4000, ...meta },
          { expenseId, memberId: samId, shareCents: 4000, ...meta },
        ],
        ...meta,
      },
    ],
    settlements: [],
    transfers: [{ fromMemberId: samId, toMemberId: alexId, amountCents: 4000 }],
    ...patch,
  };
}

function renderBudget() {
  render(
    <MemoryRouter initialEntries={[`/trips/${tripId}/budget`]}>
      <Routes>
        <Route path="/trips/:tripId/budget" element={<BudgetScreen />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("BudgetScreen", () => {
  beforeEach(() => {
    vi.mocked(isTauriRuntime).mockReturnValue(true);
    vi.mocked(loadBudget).mockReset();
    vi.mocked(markPaid).mockReset();
    vi.mocked(deleteExpense).mockReset();
  });

  it("shows the 80 percent warning, the category amount, and the settle sentence", async () => {
    vi.mocked(loadBudget).mockResolvedValue({ ok: true, value: snapshot() });
    renderBudget();
    expect(await screen.findByText("80% of the trip budget is used.")).toBeInTheDocument();
    expect(screen.getByText(/Food: USD 80.00/)).toBeInTheDocument();
    expect(screen.getByText("Sam pays Alex USD 40.00")).toBeInTheDocument();
    expect(screen.getByText(/Alex paid USD 80.00, their share is USD 40.00/)).toBeInTheDocument();
  });

  it("says the budget is used up at 100 percent", async () => {
    const full = snapshot();
    full.trip = { ...full.trip, budgetTargetCents: 8000 };
    vi.mocked(loadBudget).mockResolvedValue({ ok: true, value: full });
    renderBudget();
    expect(await screen.findByText("The trip budget is used up.")).toBeInTheDocument();
    expect(screen.queryByText("80% of the trip budget is used.")).not.toBeInTheDocument();
  });

  it("updates the remaining amount while a custom split is typed", async () => {
    vi.mocked(loadBudget).mockResolvedValue({ ok: true, value: snapshot() });
    renderBudget();
    fireEvent.click(await screen.findByRole("button", { name: "Add expense" }));
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "10.00" } });
    fireEvent.click(screen.getByLabelText("Custom amounts"));
    fireEvent.change(screen.getByLabelText("Alex's amount"), { target: { value: "4.00" } });
    fireEvent.change(screen.getByLabelText("Sam's amount"), { target: { value: "1.00" } });
    expect(screen.getByText("USD 5.00 left to assign")).toBeInTheDocument();
  });

  it("marks a payment and then shows everyone settled", async () => {
    vi.mocked(loadBudget)
      .mockResolvedValueOnce({ ok: true, value: snapshot() })
      .mockResolvedValueOnce({ ok: true, value: snapshot({ transfers: [] }) });
    vi.mocked(markPaid).mockResolvedValue({
      ok: true,
      value: {
        id: "pay-1",
        tripId,
        fromMemberId: samId,
        toMemberId: alexId,
        amountCents: 4000,
        settledAt: meta.createdAt,
        ...meta,
      },
    });
    renderBudget();
    fireEvent.click(await screen.findByRole("button", { name: "Mark as paid: Sam pays Alex USD 40.00" }));
    expect(await screen.findByText("Everyone is settled.")).toBeInTheDocument();
  });

  it("removes the expense after delete is confirmed", async () => {
    const gone = snapshot({ expenses: [], transfers: [] });
    gone.trip = { ...gone.trip, budgetTargetCents: null };
    vi.mocked(loadBudget)
      .mockResolvedValueOnce({ ok: true, value: snapshot() })
      .mockResolvedValueOnce({ ok: true, value: gone });
    vi.mocked(deleteExpense).mockResolvedValue({ ok: true, value: undefined });
    renderBudget();
    fireEvent.click(await screen.findByRole("button", { name: "Delete Lunch" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete Lunch" }));
    expect(await screen.findByText("No expenses yet. Add one to start the budget.")).toBeInTheDocument();
  });
});
