# 03 — Build Plan (execute one phase at a time)

**How Cursor should work:** read `AGENTS.md` first. Do only the requested phase. Satisfy every "Done when" item. Then write `docs/explain/phase-N.md`, update `docs/DEV-LOG.md` and `docs/CREDITS.md`, and stop.

Suggested pace for a team: roughly one phase per working session; Phases 0–7 form the MVP.

---
## Phase 0 — Scaffold and guardrails
**Tasks**
1. Confirm the project from `01-setup.md` builds and launches on Android (`npm run tauri android dev`).
2. Add Tailwind, React Router, Zustand, Zod, Vitest, ESLint/Prettier; configure TypeScript `strict`.
3. Create the folder structure from `02-architecture.md` (empty `index.ts` placeholders are fine).
4. Add scripts `check`, `android`, `android:build`. Add `.env.example`, `.gitignore` (include `.env`, keystores).
5. Create `docs/CREDITS.md` (table), `docs/DEV-LOG.md`, `docs/explain/`, `docs/planning/`.
6. Replace the template UI with a placeholder Home screen and an error boundary.
**Done when:** `npm run check` passes; app launches on emulator/phone; folder tree matches the doc.

## Phase 1 — Design system and app shell
**Tasks**
1. Tokens: colors (light/dark/high-contrast), type scale, spacing, radius. Respect system font scale.
2. UI kit in `src/ui/`: `Button`, `IconButton`, `Field` (label + input + error), `Select`, `DateField`, `Card`, `Sheet` (bottom sheet), `Toast`, `EmptyState`, `Avatar` (color + emoji), `Badge`, `BottomNav`.
3. App shell with bottom navigation for the active trip: **Plan · Budget · Feed · Checklist · Today**, plus a trip switcher and Settings.
4. First-run **walkthrough** (3 screens) and a **Help** screen with how-tos for each feature.
5. Settings: theme (system/light/dark/high-contrast), text size, "About & credits" (renders `CREDITS.md` content).
6. Unit tests for `Field` error behavior and `Button` accessibility attributes.
**Done when:** every component has labels/roles; contrast checked; walkthrough shows on first launch only; works at 200% font scale without clipping.

## Phase 2 — Data layer
**Tasks**
1. `data/db.ts`: open SQLite through `tauri-plugin-sql`, run ordered migrations in a transaction, record applied versions.
2. `001_init.sql` from the data model in `02-architecture.md` (all tables, indexes on `trip_id`, `updated_at`).
3. Domain types in `src/domain/` and Zod schemas per feature.
4. Repository interfaces + SQLite implementations for trips, members, activities, expenses (+shares), checklist, feed, polls. Each write sets `updated_at` and `dirty=1`.
5. `lib/result.ts` (`Result<T,E>`), `lib/money.ts` (cents helpers + formatting), `lib/ids.ts`.
6. Seed function `seedDemoTrip()` (hidden Settings → "Load demo trip"): "Colorado Spring Break", 4 travelers, 3 days of activities (one deliberate conflict), 8 expenses, checklist items, 5 feed posts.
**Done when:** repository tests pass using an in-memory fake; app can create/read a trip on device; killing and relaunching the app keeps data; demo trip loads in one tap.

## Phase 3 — Trips, members, invites
**Tasks**
1. Trips list (empty state), **Create Trip** form (name, destination, dates, currency, cover emoji) with Zod + Rust `validate_trip`.
2. On create: current user becomes Organizer (ask for display name once, store locally).
3. Add/edit/remove travelers by name (offline roster) and show the generated **invite code** (6 chars, `A–Z`/`0–9` excluding look-alikes like `0/O/1/I`).
4. **Join trip** screen: type invite code + display name. Offline: shows "Needs internet to join" and explains. (Full join implemented in Phase 8; stub the service interface now.)
5. Trip lifecycle: status badge; organizer can "Start trip" (→ active) and "Complete trip" (→ completed). Only forward transitions.
**Done when:** invalid dates/names show specific field errors from both layers; roles gate the Start/Complete buttons; tests cover the lifecycle state machine.

## Phase 4 — Itinerary (Scheduling + Collaboration)
**Tasks**
1. Day tabs generated from trip dates; list activities sorted by time; add/edit/delete activity (title, time range, location text, notes, attendees, est. cost).
2. Rust `find_conflicts` with unit tests (overlap, touching boundaries is not a conflict, multi-attendee). Show a **Conflict radar** banner and a warning icon + text on affected items (not color alone).
3. `validate_activity` (inside trip dates, end after start).
4. **Polls:** organizer or traveler creates "Where should we eat Friday?" with 2–5 options; one vote per member; organizer can "Turn winner into activity".
5. "Open in Maps" button using the opener plugin with a `geo:` / maps search URL (no API key needed).
**Done when:** the demo trip shows exactly one conflict; resolving it clears the banner; poll results update immediately; semantic errors display next to the right field.

## Phase 5 — Budget (Budgeting)
**Tasks**
1. Add expense: title, amount, payer, date, category, split mode (equal / custom amounts / percent) with live "remaining to assign" indicator.
2. Rust `validate_expense` (shares sum exactly to amount; payer is a member; positive amount) and `settle_up` with thorough tests (zero balances, uneven cents, 2/3/5 people, already-settled amounts).
3. Budget screen: total spent, per-person paid vs owed, category breakdown (simple accessible bar chart with text labels), and **Settle up** list ("Sam pays Alex $23.40") with "Mark as paid".
4. Optional trip budget target with a progress bar and warning at 80% / 100% (icon + text).
**Done when:** property-style tests prove balances always sum to zero and transfers never exceed N−1; editing/deleting an expense updates balances; multi-row writes are transactional.

## Phase 6 — Organization and Communication
**Tasks**
1. **Checklist:** packing and to-do groups, assign to a member, "Mine" filter, progress ring (with percentage text).
2. **Feed:** announcements (organizer-only toggle), quick updates ("Running 10 min late", "At the meeting spot"), newest first, relative timestamps.
3. **Vault:** label + text (confirmation numbers, addresses); visibility all/organizer. Plain storage first; encryption in Phase 10 stretch.
4. Global "Trip search" across activities, checklist, feed, vault labels.
**Done when:** everything works offline; empty states guide the first action; search returns grouped results.

## Phase 7 — Today mode and Recap (Trip management → completion)
**Tasks**
1. **Today** tab (active trips): "Up next" card with time-until, location, attendees; the rest of today's timeline; quick actions (add expense, post update, open maps).
2. Optional local notifications: reminder 30 min before the next activity (notification plugin; ask permission with a clear explanation).
3. **Recap** (completed trips): stats (days, activities, total spent, per-person spend, biggest expense, checklist completion), a rendered **Recap card** (HTML → PNG) using the app icon motif.
4. Export trip as JSON and as plain-text itinerary.
**Done when:** switching a trip's status changes available tabs; recap numbers match the budget screen exactly (test it); card renders at 1080×1350.

## Phase 8 — Sync and real collaboration
**Tasks**
1. Create Supabase project (team does this manually). Cursor writes `supabase/schema.sql` with tables, RLS policies, and RPCs `create_trip`, `join_trip(code, display_name)` per `02-architecture.md`.
2. `data/sync/`: connectivity detector, push dirty rows, pull since `last_pulled_at`, merge LWW, mark clean. Realtime subscription triggers pull.
3. Visible sync status chip: Synced / Syncing / Offline (pending N changes).
4. Join flow completed: typing the code on phone B imports the trip.
5. Tests for `merge.ts`: concurrent edits, delete vs edit, out-of-order arrival, idempotent re-pull.
**Done when:** two phones show each other's new expense/poll vote within ~2 seconds online; airplane-mode edits sync after reconnect; no crashes when the server is unreachable.

## Phase 9 — Native social integration
Follow `docs/04-social-integration.md`. **Done when** its acceptance checklist passes on a real phone.

## Phase 10 — Hardening and polish
**Tasks**
1. Error handling audit: every `invoke`/DB call returns `Result`; user-friendly messages; global error boundary; no unhandled rejections.
2. Accessibility audit on every screen (labels, focus order, contrast, 200% text, TalkBack pass). Record results in `docs/planning/accessibility-audit.md`.
3. Performance: lists virtualized only if needed; app cold-start under ~2 s on the demo phone.
4. Stretch: encrypted vault (Rust AES-GCM + Argon2id) with tests, passphrase prompt, and a plain-English explanation in `docs/explain/`.
5. Custom icon, splash screen, and adaptive icon finalized; remove all template/default branding.
6. Release signing + `npm run android:build`; install on all demo phones; run the **full demo script** 3 times with zero errors.
**Done when:** `npm run check` is green, release APK installs cleanly, and the checklist in `05-judge-docs-and-presentation.md` ("Pre-competition checklist") is all ticked.

## Phase 11 — Documentation and presentation
Fill in the templates in `docs/05-judge-docs-and-presentation.md`. Cursor may draft; the **team must edit every document so it reflects their real process, decisions, and words**. Final README, CREDITS, architecture diagram export, wireframes, journey map.
**Done when:** a teammate who has never seen the repo can run it from the README and find every judged item in under a minute.

---
## Feature freeze rule
**No new features after Phase 9.** Phases 10–11 are bug fixing, polish, documentation, and rehearsal only.
