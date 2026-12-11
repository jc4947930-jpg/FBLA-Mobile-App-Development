# Dev Log
<!-- Append 3-6 lines per completed task: date, what changed, why, what was hard. -->

2026-12-10 — Phase 2 data layer. Added `001_init.sql` (every table from the architecture doc, integer cents, sync columns, indexes on `trip_id` and `updated_at`). `db.ts` opens `sqlite:tagalong.db`; the Rust SQL plugin applies that file inside `Database.load` because sqlx wraps each migration in a transaction and records it in `_sqlx_migrations`. The JavaScript plugin API cannot hold a transaction across its connection pool.

Repositories for trips, members, activities, expenses and shares, checklist, feed, and polls. Every write sets `updated_at` and `dirty = 1`. Vitest covers an in-memory fake, including the Colorado Spring Break seed (4 travelers, 8 activities with one overlap, 8 expenses, 6 checklist items, 5 feed posts). Settings → “Load demo trip” calls that seed. A Rust test closes the SQLite file and reopens it to prove the rows are still there.

Hard part: plugin-sql has no transaction command (plugins-workspace #886), so migrations had to go through the Rust migrator, and an expense plus its shares are still sequential writes until Phase 5.

2026-12-10 — Phase 3 trips, members, and invites. The home screen lists trips or an empty state, and Create Trip checks the form with Zod, then calls `validateTrip`. That function is the seam for the Rust `validate_trip` command (end date on or after start date). Outside the phone shell the same date rule runs in TypeScript so tests and the browser preview still show the field error. The first trip asks for a display name and stores it on the organizer member (`is_me`); the next trip reuses that name. Invite codes are 6 characters from an alphabet that drops 0, O, 1, and I. Join explains that copying someone else's trip needs internet and calls a `JoinService` stub. Status moves only planning → active → completed, and only for the organizer on this phone.

Hard part: keeping the date message identical in Rust and in the TypeScript fallback, and not treating the browser preview as the phone database.

2026-12-10 — Phase 4 itinerary. Day tabs are the trip's dates. Activities can be added, edited, and deleted. Rust `find_conflicts` flags two activities on the same day only when their times overlap and they share a person; an activity that ends at 11:00 and another that starts at 11:00 is not a conflict. The Colorado seed is exactly one pair (Pikes Peak 10:00–12:00 and the Incline 11:00–12:30, Jordan, 60 minutes). `validate_activity` requires the day to fall on the trip and the end time to be later, and the form shows that text on the matching field. A poll has one row per traveler; tapping another option replaces that vote and the counts update immediately. The organizer can turn a single winner into an activity, which opens the form with that label as the title and location. Open in Maps calls the opener plugin with a `geo:` search URL. The plugin's default permission does not allow `geo:`, so the capability adds that scope. No API key.

Hard part: the opener URL allow-list, and keeping the activity messages identical in Rust and in the TypeScript fallback used outside the phone.

2026-12-10 — Phase 5 budget. Expenses can be split equally, by a dollar amount, or by a whole percent. Equal and percent splits give every leftover cent to the payer so the shares add up to the amount. Rust `validate_expense` rejects a payer who is not on the trip, a non-positive amount, and any share list that is not exact. `settle_up` turns what each person paid and owes, minus payments already marked, into the shortest practical list: the biggest creditor is matched with the biggest debtor, ties broken by member id. Marking a payment writes a settlement row, and editing or deleting an expense changes that list because it is computed from the current rows.

The expense row and its shares are one sqlx transaction on the connection pool the SQL plugin already opened. The JavaScript plugin still cannot hold BEGIN and COMMIT across pooled calls. An optional trip budget is a nullable cents column (`002_budget_target.sql`). The screen warns at 80% and at 100% with a warning mark and a sentence, and the category chart repeats each total in text.

Hard part: binding cents as integers inside that transaction, and keeping the TypeScript split identical to the Rust one the phone saves.

2026-12-10 — Phase 6 checklist, feed, vault, and search. Packing and to-do items can be assigned to a traveler. Mine keeps only the items assigned to this phone, while the ring still counts the whole list and writes the percent next to the circle. The feed is newest first. Two buttons post "Running 10 min late" and "At the meeting spot", and only an organizer can turn a post into an announcement. Vault rows are a label plus text, stored as written in `body_encrypted` until Phase 10 encrypts that column. A traveler's load drops organizer-only rows before the screen sees them. Search groups activities, checklist text, feed text, and vault labels. It does not search the saved vault text.

Hard part: keeping a confirmation number off the traveler's screen and out of search without a second copy of the row.

2026-12-10 — Phase 7 today and recap. An active trip gets a Today link: the next activity that has not ended, how long until it, where it is, who is going, and the rest of today. Quick actions open the budget, post a feed update, or open Maps. A reminder button explains that the alert stays on the phone, then asks Android for permission and schedules it 30 minutes before the start. A completed trip swaps that link for Recap. The total and each person's paid and share lines are the same functions the budget screen uses. The card is HTML at 1080×1350, saved as a PNG, with the compass-pin and three dots drawn in the page. Export writes JSON of the trip rows and a plain-text itinerary.

Hard part: a phone webview can paint that HTML-to-PNG step blank, so a blank result is drawn again from the same words. Desktop Tauri also ignores the schedule and shows the notification immediately.

2026-12-10 — Phase 8 sync. `supabase/schema.sql` adds `trips` (so a code can be looked up before someone is a member), `trip_members`, and `sync_records`, with row level security so only members of a trip can read or write its rows. Organizer-only vault rows stay with the person who created the trip. The app signs in anonymously with the anon key. There is no service key in the app.

Dirty rows are pushed, then rows newer than `last_pulled_at` are pulled. The newer `updated_at` wins, including when one side deleted the row. The same row pulled again does nothing. A realtime event starts a pull, and the loop also tries every two seconds. If the server is down, the chip says Offline and the phone keeps its own data. Join types the code, pulls that trip, and adds this phone as a traveler.

Hard part: the joiner is not a member yet, so the invite code cannot live only inside `sync_records` or row level security would hide it. `create_trip` takes the trip id and the code; the architecture names that function but not its arguments.

2026-12-10 — Docs for the Supabase project and for explaining the code. `docs/06-supabase-setup.md` is the click-path: anonymous sign-ins, the publishable key (not the secret), running `supabase/schema.sql` once, and rebuilding so Vite actually inlines `.env`. `docs/explain/how-the-code-works.md` is the file a teammate opens when a judge asks which layer saved a row. The phase notes stay the longer Q&A.

Hard part: the dashboard now shows a publishable key and still accepts the old anon JWT, and anonymous sign-in is off until someone turns on both new sign-ups and anonymous users. CAPTCHA has to stay off because the app does not send a challenge token.

2026-12-10 — Rewrote the code walkthrough for teammates who have to explain it without living in the files. `docs/explain/how-the-code-works.md` now leads with a sentence to say, then the path to open if a judge asks. The Supabase page got the same treatment on the "what is a key" answers. The click-by-click setup is unchanged.
