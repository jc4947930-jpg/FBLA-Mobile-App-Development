import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { joinTrip } from "../../services/join";
import { JoinScreen } from "./JoinScreen";

vi.mock("../../services/join", () => ({
  joinTrip: vi.fn(async () => ({ ok: false, error: "Needs internet to join." })),
}));

describe("JoinScreen", () => {
  beforeEach(() => {
    vi.mocked(joinTrip).mockResolvedValue({ ok: false, error: "Needs internet to join." });
  });

  it("explains that joining needs internet and rejects a short code", async () => {
    render(
      <MemoryRouter>
        <JoinScreen />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Needs internet to join/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Invite code"), { target: { value: "nope" } });
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Sam" } });
    fireEvent.click(screen.getByRole("button", { name: "Join trip" }));
    expect(await screen.findByText("Use 6 letters or digits")).toBeInTheDocument();
  });

  it("shows the join result after a valid code", async () => {
    render(
      <MemoryRouter>
        <JoinScreen />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("Invite code"), { target: { value: "peak27" } });
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Sam" } });
    fireEvent.click(screen.getByRole("button", { name: "Join trip" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Needs internet to join.");
  });

  it("opens the trip after the code is accepted", async () => {
    vi.mocked(joinTrip).mockResolvedValueOnce({ ok: true, value: { tripId: "trip-1" } });
    render(
      <MemoryRouter initialEntries={["/join"]}>
        <Routes>
          <Route path="/join" element={<JoinScreen />} />
          <Route path="/trips/:tripId" element={<p>Opened trip</p>} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("Invite code"), { target: { value: "peak27" } });
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Sam" } });
    fireEvent.click(screen.getByRole("button", { name: "Join trip" }));
    expect(await screen.findByText("Opened trip")).toBeInTheDocument();
  });
});
