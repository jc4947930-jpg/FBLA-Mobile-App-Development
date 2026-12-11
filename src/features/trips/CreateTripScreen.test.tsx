import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { END_BEFORE_START } from "../../services/validateTrip";
import { CreateTripScreen } from "./CreateTripScreen";

describe("CreateTripScreen", () => {
  it("shows a name error and an end-date error together", async () => {
    render(
      <MemoryRouter>
        <CreateTripScreen />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "Moab" } });
    fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2027-03-20" } });
    fireEvent.change(screen.getByLabelText("End date"), { target: { value: "2027-03-10" } });
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Alex" } });
    fireEvent.click(screen.getByRole("button", { name: /Mountains/ }));
    fireEvent.click(screen.getByRole("button", { name: "Create trip" }));
    expect(await screen.findByText("Enter a name")).toBeInTheDocument();
    expect(screen.getByText(END_BEFORE_START)).toBeInTheDocument();
  });
});
