# Phase 3 — Trips, members, invites

You can make a trip on this phone, put your group on it, and move that trip from planning to active to completed. Joining a trip that already lives on someone else's phone waits until the app can sync.

## What you can do

The home screen lists every trip saved on this phone. If there are none, it says so and points at **Create a trip**. Each row shows the cover emoji, the name, the destination, the dates, and a status word: Planning, Active, or Completed.

**Create a trip** asks for a name, a destination, a start date, an end date, a 3-letter currency, and a cover. The first time, it also asks for your name. You become the organizer. The next trip you create reuses that name, because it is already stored on a member row marked `is_me`. The trip starts in **Planning**. The app makes a 6-character invite code and shows it on the trip screen. Read the code out loud. The other person types it. There is no QR code.

On the trip screen you can add a traveler by name, rename anyone, and remove a traveler. The organizer stays. **Start trip** moves Planning to Active. **Complete trip** moves Active to Completed. Those buttons are only on the organizer's phone. A finished trip does not go backward.

**Join with a code** asks for the code and a name, then says joining needs internet. The screen explains that this phone can still plan a trip by itself, and that joining copies a trip from the organizer's phone once sync exists. The button calls a `JoinService` that always returns that message. The real join arrives in Phase 8.

## Where the code lives

- `src/app/HomeScreen.tsx` is the trip list, the empty state, and the links to create, join, and settings.
- `src/app/router.tsx` adds `/trips/new`, `/trips/:tripId`, and `/join`.
- `src/features/trips/CreateTripScreen.tsx` is the form. `createTripIssues.ts` runs the Zod schema first, then the date check, and keeps the first message for each field.
- `src/features/trips/schema.ts` is the instant check: name length, a real `YYYY-MM-DD` date, a 3-letter currency, an emoji, and an invite code of 6 letters or digits.
- `src/services/validateTrip.ts` is the seam. In the phone app it calls the Rust command `validate_trip`. In tests and `npm run dev` it applies the same end-date rule locally, with the same message.
- `src-tauri/src/domain/validate.rs` is that rule: the end date is on or after the start date, and both dates are real. `src-tauri/src/commands/validate.rs` is the thin command wrapper.
- `src/services/tripWorkflow.ts` writes the trip and the organizer, adds and renames and removes travelers, and advances the status. `src/services/trips.ts` opens the database and calls that workflow. Screens never import the database.
- `src/domain/lifecycle.ts` is the state machine: planning → active → completed, one step at a time, organizer only.
- `src/lib/inviteCode.ts` builds the code from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`.
- `src/features/trips/TripScreen.tsx` shows the code, the status buttons, and the roster. `RosterEditor.tsx` is add, edit, and remove.
- `src/features/trips/JoinScreen.tsx` and `src/services/join.ts` are the join form and the `JoinService` stub.

## Patterns to name

**Layered architecture.** The screen calls a service. The service calls a repository. The repository writes SQLite. The form does not import SQL.

**Two checks.** Zod checks shape while the person is filling the form (a name, a real date, a currency code). Rust `validate_trip` checks the trip rule: the end date is on or after the start date. Both return `{ field, code, message }`, so the form can show either next to the right input.

**State machine.** Status is not a free dropdown. `transitionStatus` allows only the next forward step. The service asks `canChangeStatus` before it writes.

**Seam for a later feature.** `JoinService.join(code, displayName)` is the function Phase 8 will replace with the server call. The screen already depends on that interface, not on a network library.

## Five questions a judge might ask

**1. Why do you validate in two places?**
Zod answers immediately: "Enter a name" or "Use YYYY-MM-DD". That is shape. The date order is a trip rule, so it lives in Rust, where the other trip rules will live, and the form shows that message on the end date. The TypeScript copy exists only so tests and the browser preview can show the same sentence when the Rust command is not there. On the phone, the command is what runs.

**2. Why does the invite code skip 0, O, 1, and I?**
Someone will read the code aloud. Zero and the letter O look the same, and so do one and the letter I. The generator never uses those four. The typed code is still checked as six letters or digits, which is the shape rule. Joining itself does not run until sync exists.

**3. Why can't you reopen a completed trip or skip straight to completed?**
The status is a one-way story: you plan, then you are on the trip, then you are done. `transitionStatus` rejects every other pair, including planning → completed and completed → active. Tests loop all nine pairs and expect only two to succeed.

**4. Why are Start trip and Complete trip hidden for some people?**
Only the member marked `is_me` with the role organizer can change the status. A traveler on this phone sees the sentence "Only the organizer can start or complete this trip" instead of a button. The service checks the same rule, so hiding the button is not the only lock.

**5. Where is "my name" stored, and why does Join refuse to work offline?**
The name is a row in `members` with `is_me` set. Trip data stays in SQLite. We do not put it in `localStorage`, which is only for things like theme. Join is different: it has to copy a trip that was created on another phone. That copy needs the network and the Phase 8 sync. Until then the screen says "Needs internet to join" and explains that planning a trip on this phone still works with no connection.
