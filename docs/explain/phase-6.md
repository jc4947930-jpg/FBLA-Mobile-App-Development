# Phase 6 — Checklist, feed, vault, and search

Open a trip and use **Open the checklist**, **Open the feed**, **Open the vault**, or **Search this trip**. None of these screens need the internet. They read and write the SQLite database on the phone.

## What you can do

The checklist has two groups, Packing and To-do. Add an item, assign it to a traveler or leave it unassigned, and check it off. **Mine** keeps the list to items assigned to the person marked "me" on this phone, and a sentence says that is what you are looking at. The ring is the whole list, not the filtered one. The percent is drawn in the ring and written beside it, for example "1 of 2 done (50%)". An empty list says to add the first item, and still shows 0%.

The feed is newest first. Each post names its kind (Announcement or Update), the author, the text, and a relative time such as "10 minutes ago". **Running 10 min late** and **At the meeting spot** post those sentences as updates. The organizer also gets an Announcement checkbox. A traveler does not see that checkbox, and the save is rejected if an announcement is sent anyway.

The vault stores a label and a piece of text, such as a confirmation number or an address. The text is saved as typed in the column named `body_encrypted`. Phase 10 is what encrypts that column. Until then the name is kept so the cipher can replace the value without a new table. **Everyone** items are visible to the group. **Organizers only** items are visible to the organizer on this phone. A traveler's load never includes those rows, and the screen filters again before drawing them. The words "Everyone" and "Organizers only" say who can see the item.

Search asks for a word and groups the hits under Activities, Checklist, Feed, and Vault. Activities match the title, location, or notes. Checklist matches the item text. Feed matches the post. Vault matches the label only, so a confirmation number does not show up in the results. A traveler's search also skips organizer-only labels. An empty box explains what the search covers. A word with no hits says "No matches."

Each screen has a loading line, a message when the phone database is unavailable, a message when the trip is not on this phone, and an error line if a read fails. Empty lists tell you the first thing to add.

## Where the code lives

- `src/services/checklist.ts` loads items and checks that an assignee is on the trip. `checklistPercent` and `mineOnly` are the ring and the Mine filter.
- `src/features/checklist/components/ChecklistScreen.tsx` is the list, the form, and the filter. `ChecklistParts.tsx` is the ring and one group of rows.
- `src/services/feed.ts` loads posts, turns a timestamp into a relative phrase with date-fns, and rejects an announcement unless the author is an organizer.
- `src/features/feed/components/FeedScreen.tsx` is the list, the post box, the announcement checkbox, and the two quick buttons.
- `src/services/vault.ts` loads rows the current person is allowed to see, and rejects an organizer-only save from anyone else. `src/features/vault/schema.ts` checks the label and the text. `VaultScreen.tsx` is the list and the form.
- `src/services/search.ts` loads the four lists and groups a query. `SearchScreen.tsx` is the box and the four headings.
- `src/data/repositories/sqliteVault.ts` and `memoryVault` in `memoryPeople.ts` are the vault table. Checklist and feed repositories were already built in Phase 2. The demo trip now also has a hostel confirmation everyone can see and a cabin address only the organizer can see.

## Patterns to name

**Repository, then a service, then a hook.** The screen never writes SQL. The hook calls a service function that returns a `Result`. The service calls the repository.

**Two checks.** Zod checks the shape (some text, a known group, a known visibility). The service checks the meaning: the assignee is on the trip, only an organizer posts an announcement, and only an organizer hides a vault row.

**Same rule in two places for the vault.** The service drops organizer-only rows before React state. The screen runs the same filter again so a missed filter still does not draw the text.

## Five questions a judge might ask

**1. Why is the percent written out if the ring already shows it?**
The ring is a picture. The sentence "1 of 2 done (50%)" is the same number in text, so the meaning does not depend on color or on being able to see the circle. The progress bar's accessible name repeats that percent. The sentence uses normal text, so it grows when the phone's text size is turned up.

**2. Who is allowed to post an announcement?**
Only the organizer on this phone. The checkbox is not drawn for a traveler. `announcementIssue` also rejects the save, so hiding the checkbox is not the only check. Updates, including the two quick buttons, are allowed for anyone on the trip.

**3. What can a traveler see in the vault?**
Rows marked Everyone. Organizer-only rows are removed in `loadVault` before they reach the screen, and `visibleVault` removes them again at draw time. Search uses that same filter, and it matches labels only, so the confirmation text is not a search result.

**4. What does Mine change, and what does it leave alone?**
Mine shows items whose assignee is the member with `isMe` on this phone. If none of those exist, the screen says nothing is assigned to you. The ring still uses every item, so filtering the list does not change the trip's progress.

**5. Why does this work with the phone in airplane mode?**
The lists live in SQLite on the device. Adding an item, posting an update, and searching do not call the network. The feed time is computed on the phone from the post's timestamp. Sync is a later phase. If the app is opened outside the phone shell, the screen says to open Tagalong on the phone instead of pretending the database is there.
