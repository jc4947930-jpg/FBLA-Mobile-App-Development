# Phase 8 — Sync

Creating the Supabase project, the keys, and the schema is `docs/06-supabase-setup.md`. This file is what the sync code does after that.

The phone's database is still the copy you edit. When the phone is online, Tagalong copies changed rows to Supabase and brings back rows the other phones changed. When it is not online, nothing is lost and the app does not crash.

## What you can do

The status line at the top says **Synced**, **Syncing**, or **Offline**. Offline with a number means those edits are saved on this phone and will upload after the connection comes back.

Create a trip on one phone and leave that phone online once. It registers the invite code. On the other phone, Join asks for that code and a name. The trip, its travelers, and its rows download, and the second phone adds itself as a traveler. The first phone then sees that name.

An expense, a poll vote, or any other edit on one phone shows up on the other within a couple of seconds while both are online. Edits made in airplane mode upload after the phone is online again.

## Where the code lives

- `supabase/schema.sql` is run once in the Supabase SQL editor. It creates `trips`, `trip_members`, and `sync_records`, turns on row level security, and adds `create_trip` and `join_trip`.
- `src/data/sync/merge.ts` decides which copy wins. Tests cover two edits, a delete against an edit, an older row that arrives late, and pulling the same row twice.
- `src/data/sync/read.ts` reads dirty rows out of SQLite. `apply.ts` writes a winning row back and clears the dirty flag only if the phone has not edited it again.
- `src/data/sync/engine.ts` is one cycle: register the trip, push dirty rows, pull, merge. A network or database error returns Offline.
- `src/data/sync/supabaseRemote.ts` is the only file that talks to Supabase. It uses the anon key and anonymous sign-in.
- `src/services/sync.ts` starts that cycle when the app opens, when the phone goes online, when a realtime event arrives, and every two seconds.
- `src/features/sync/SyncChip.tsx` is the status line. Screens reload after a pull actually writes rows.
- `src/services/join.ts` and `src/features/trips/JoinScreen.tsx` finish the join that Phase 3 only stubbed.

## Patterns to name

**Offline first.** SQLite stays the source of truth. Supabase is a copy. `dirty = 1` means "not pushed yet."

**Last write wins.** Each row has an `updated_at`. The newer instant replaces the older one. A delete is just a row whose newer instant says it is deleted. An equal instant means we already have that row, so a second pull does not write it again.

**The anon key is not a master key.** Row level security checks `trip_members`. The functions that create or join a trip run with definer rights because the joiner is not a member yet. The service role key is never in the app.

## Five questions a judge might ask

**1. Why doesn't the app ask for an email or password?**
Each phone signs in anonymously and keeps that user id. People on the trip are display names. We do not store email, phone numbers, or passwords.

**2. What happens if two people edit the same expense while offline?**
Each save stamps `updated_at`. When both phones upload, the later stamp replaces the earlier one, on the server and on the other phone. If the stamps are the same instant, the phone keeps what it already stored.

**3. What if one person deletes an expense and the other edits it?**
Whichever action has the later `updated_at` wins. A delete sets `deleted_at` on the phone and `deleted = true` on the server. Lists hide that row. It is not erased, so a late older edit cannot bring it back.

**4. How can someone join with a code if they are not a member yet?**
Membership is what row level security checks, so a non-member cannot read `sync_records`. `join_trip` is a database function that looks up the code in `trips` and adds the caller to `trip_members`. After that, the normal policies let the pull through.

**5. What happens when the server is unreachable?**
The cycle catches the failure and the status line says Offline. Rows stay on the phone. Join says it could not reach the server, or that it needs internet. Nothing throws out to a blank screen.
