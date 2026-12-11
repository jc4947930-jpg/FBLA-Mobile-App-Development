import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TripStatusActions } from "./TripStatusActions";

describe("TripStatusActions", () => {
  it("shows Start trip only to the organizer", () => {
    const { rerender } = render(
      <TripStatusActions status="planning" isOrganizer pending={false} onAdvance={() => undefined} />,
    );
    expect(screen.getByRole("button", { name: "Start trip" })).toBeInTheDocument();
    rerender(
      <TripStatusActions status="planning" isOrganizer={false} pending={false} onAdvance={() => undefined} />,
    );
    expect(screen.queryByRole("button", { name: "Start trip" })).not.toBeInTheDocument();
    expect(screen.getByText("Only the organizer can start or complete this trip.")).toBeInTheDocument();
  });

  it("shows Complete trip while active and no button after that", () => {
    const { rerender } = render(
      <TripStatusActions status="active" isOrganizer pending={false} onAdvance={() => undefined} />,
    );
    expect(screen.getByRole("button", { name: "Complete trip" })).toBeInTheDocument();
    rerender(
      <TripStatusActions status="completed" isOrganizer pending={false} onAdvance={() => undefined} />,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText("This trip is completed.")).toBeInTheDocument();
  });
});
