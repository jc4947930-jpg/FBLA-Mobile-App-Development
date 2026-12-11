import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isTauriRuntime } from "../../../services/runtime";
import type { VaultSnapshot } from "../../../services/vault";
import { loadVault } from "../../../services/vault";
import { VaultScreen } from "./VaultScreen";

vi.mock("../../../services/runtime", () => ({
  isTauriRuntime: vi.fn(() => true),
}));

vi.mock("../../../services/vault", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../services/vault")>();
  return { ...actual, loadVault: vi.fn(), createVaultItem: vi.fn(), deleteVaultItem: vi.fn() };
});

const tripId = "00000000-0000-4000-8000-000000000001";
const meta = {
  createdAt: "2026-12-10T12:00:00.000Z",
  updatedAt: "2026-12-10T12:00:00.000Z",
  deletedAt: null,
  dirty: true,
};

function snapshot(role: "organizer" | "traveler" | undefined): VaultSnapshot {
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
    members: [],
    role,
    items: [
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

function renderVault() {
  render(
    <MemoryRouter initialEntries={[`/trips/${tripId}/vault`]}>
      <Routes>
        <Route path="/trips/:tripId/vault" element={<VaultScreen />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("VaultScreen", () => {
  beforeEach(() => {
    vi.mocked(isTauriRuntime).mockReturnValue(true);
    vi.mocked(loadVault).mockReset();
  });

  it("shows an empty state", async () => {
    const empty = snapshot("organizer");
    empty.items = [];
    vi.mocked(loadVault).mockResolvedValue({ ok: true, value: empty });
    renderVault();
    expect(
      await screen.findByText("Nothing saved yet. Add a confirmation number or an address below."),
    ).toBeInTheDocument();
  });

  it("hides organizer items from a traveler", async () => {
    vi.mocked(loadVault).mockResolvedValue({ ok: true, value: snapshot("traveler") });
    renderVault();
    expect(await screen.findByText("Hostel confirmation")).toBeInTheDocument();
    expect(screen.getByText("PEAK-2048")).toBeInTheDocument();
    expect(screen.getByText("Everyone")).toBeInTheDocument();
    expect(screen.queryByText("Cabin address")).not.toBeInTheDocument();
    expect(screen.queryByText("12 Ruxton Ave")).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Organizers only" })).not.toBeInTheDocument();
  });

  it("shows organizer items and the visibility choice", async () => {
    vi.mocked(loadVault).mockResolvedValue({ ok: true, value: snapshot("organizer") });
    renderVault();
    expect(await screen.findByText("Cabin address")).toBeInTheDocument();
    expect(screen.getByText("12 Ruxton Ave")).toBeInTheDocument();
    expect(screen.getAllByText("Organizers only").length).toBeGreaterThan(0);
  });

  it("shows a load error", async () => {
    vi.mocked(loadVault).mockResolvedValue({ ok: false, error: "Could not load the vault." });
    renderVault();
    expect(await screen.findByText("Could not load the vault.")).toBeInTheDocument();
  });
});
