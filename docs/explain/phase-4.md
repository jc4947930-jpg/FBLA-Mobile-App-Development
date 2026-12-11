# Phase 4 — Itinerary

The plan screen is where the group sees each day of the trip. Open a trip and tap **Open the plan**. The days across the top are the trip's start date through its end date. The list under the selected day is that day's activities, earliest first.

## What you can do

Add an activity with a title, a day, a start and end, a location, notes, who is going, and an optional estimated cost. Edit and delete work on the same card. Delete asks you to tap again so one miss does not remove the row.

If two activities on the same day overlap and share a traveler, a **Conflict** banner appears at the top. The word Conflict is written out, and a warning mark sits beside it. Each overlapping card says who is double-booked and for how many minutes. Color is not the signal. Fixing the times, the day, or the attendees, or deleting one of the activities, removes the banner.

The Colorado Spring Break demo has one conflict: on Tuesday 16 March 2027, Jordan is on the Pikes Peak hike (10:00–12:00) and the Manitou Incline (11:00–12:30). Those ranges share 60 minutes. Riley is only on the hike, and Alex is only on the Incline, so the pair names Jordan. An activity that ends at the same minute the next one starts is not a conflict. Garden of the Gods ending at 11:00 and a later lunch are separate.

Saving an activity checks the form twice. Zod checks the shape (a real date, `HH:mm`, a title). Rust `validate_activity` checks the meaning: the day is inside the trip, and the end is later than the start. A failure shows under that field. The browser preview cannot call Rust, so the same sentences are repeated in TypeScript there. The phone calls the command.

Polls sit under the day. Anyone on the trip can ask a question with 2 to 5 options. Each traveler has one vote; tapping a different option replaces it, and the counts change immediately. If one option is ahead, the organizer can tap **Turn winner into activity**. That opens the activity form with the winning label as the title and the location. A tie, or no votes, does not pick a winner.

**Open in Maps** on a card asks the phone's maps app to search for that location. The link is `geo:0,0?q=` plus the place name. There is no maps API key. The opener plugin's default permission only allows http, https, mailto, and tel, so the app capability also allows `geo:`.

## Where the code lives

- `src-tauri/src/domain/conflicts.rs` is `find_conflicts`. It takes activity times and a separate attendance list. It returns one record per overlapping pair, the shared people, and the overlap in minutes. The Colorado schedule is a unit test that expects exactly one conflict.
- `src-tauri/src/domain/activity.rs` is `validate_activity`. It reuses the calendar check from `domain/validate.rs` (the same one trip dates use).
- `src-tauri/src/commands/conflicts.rs` and `commands/activity.rs` are the Tauri commands. They only forward into those functions.
- `src/services/itinerary.ts` is what the screen calls. `validateActivity` and `findConflicts` return a `Result`. Outside the phone, `validateActivity` uses the TypeScript copy; `findConflicts` does not guess and asks you to open the phone.
- `src/features/itinerary/PlanScreen.tsx` is the view: day tabs, the banner, the cards, and the maps button. `PollSection.tsx` is the vote list. `useItinerary.ts` loads the trip and writes changes. `activityIssues.ts` keeps a field's Zod message when both checks complain about that field.
- `src/features/trips/TripScreen.tsx` links here. The route is `/trips/:tripId/plan`.

## Patterns to name

**Pure domain core.** Overlap math does not touch the database or the screen. The command passes in the rows. `cargo test` can prove the rules without a phone.

**Two checks.** Zod is the instant shape check. Rust is the authority for "does this activity make sense on this trip?" Both use `ValidationIssue` with a `field`, so the form can put the sentence under the right input.

**Repository, then command.** Saving an activity still goes through `ActivityRepository` (SQLite). Detecting conflicts is not a query. It is a Rust function over the rows the repository already returned.

## Five questions a judge might ask

**1. Why is 11:00–12:00 not a conflict with something that ends at 11:00?**
A conflict is time that is actually shared. If one activity ends at the minute the next one starts, the overlap is zero. The comparison is strict: the later start must be before the earlier end. Touching endpoints do not count. The Pikes Peak / Incline pair does count, because 11:00 is before 12:00.

**2. How do you know the demo trip has exactly one conflict?**
`find_conflicts` is tested with the same eight activities and the same attendees as the Colorado seed. The test expects one pair, on 2027-03-16, 60 minutes, and only Jordan. The other pairs are on different days, do not overlap, or do not share a person. Deleting or moving one of those two activities makes the function return an empty list, and the banner is that list.

**3. Why is there a TypeScript copy of `validate_activity`?**
The phone calls the Rust command. Vitest and `npm run dev` have no Rust runtime, and the form still needs to show "End time must be after the start time" under End. The TypeScript path repeats those sentences so the preview matches the phone. The comment in `itinerary.ts` says to keep the wording identical to `activity.rs`. Conflict detection is not copied. That list is only computed in Rust, on the phone.

**4. How is the conflict visible without relying on color?**
The banner says "Conflict:" and names the person and both activities. Each affected card repeats a warning mark and a sentence ("overlaps … for …, 60 min."). A screen reader gets that text from a status region. Red is not required to understand it.

**5. How can Maps open with no API key, and how is a vote limited to one per person?**
The button calls `openUrl` from the opener plugin with a `geo:` search URL. The operating system hands that to the maps app. We do not call Google or Apple's web APIs. `poll_votes` has a primary key of poll plus member, and `vote` updates that row if the person taps a different option. The screen replaces that person's vote in memory as soon as the write returns, so the count changes without waiting for another full reload.
