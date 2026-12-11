# 06 — Set up Supabase

Supabase is the shared online copy of a trip. The phone still works with no account: you can plan, and the status line stays **Offline**. Join needs this setup, because the second phone looks up the invite code online.

**If a judge asks what the keys are:** the app gets a web address and a public key, the way a website has a URL. That key names our project. It does not unlock every trip. A separate lock, row level security, only lets a phone read trips it has joined. The database password and the secret key stay off the phones and out of the slides.

Do this once, on a laptop, before you build the APK you will demo.

## 1. Create the project

1. Sign in at [supabase.com](https://supabase.com) and create a project. Pick the region closest to where you will present. The name can be `tagalong`.
2. Save the database password somewhere that is not the repo. That password is for the Supabase SQL connection. Tagalong never asks for it.
3. Wait until the project status is healthy. A brand-new project can take a minute before the SQL editor will run.

A free project that sits unused can pause. Open the dashboard the day before you present so the first join is not waiting on a cold start.

## 2. Turn on anonymous sign-in

Tagalong calls `signInAnonymously()` in `src/data/sync/supabaseRemote.ts`. Each phone gets a user id and keeps it. There is no email and no password.

In the dashboard open **Authentication → Sign In / Providers**, then the user sign-ups section:

1. **Allow new users to sign up** stays on. An anonymous user is a new user. If this is off, sign-in returns "Signups not allowed."
2. Turn on **Allow anonymous sign-ins**. New projects start with this off. If it stays off, Join says to turn anonymous sign-ins on.
3. Leave CAPTCHA and Turnstile **off**. The app does not send a captcha token, so a required challenge makes every sign-in fail.

Anonymous sign-ins are limited to 30 new users per hour per IP address. A normal demo uses two. Wiping and reinstalling the app many times on the same Wi-Fi the morning of the event can hit that limit, because a reinstall starts a new anonymous user. The session survives a normal restart, so you do not sign in again every launch.

## 3. Copy the URL and the publishable key

Open **Project Settings → API Keys** (older projects: **Settings → API**).

| Copy this | Into |
|---|---|
| Project URL, shaped like `https://xxxxxxxx.supabase.co` | `VITE_SUPABASE_URL` |
| Publishable key, shaped like `sb_publishable_...` | `VITE_SUPABASE_ANON_KEY` |

The legacy anon key (a long JWT starting with `eyJ`) still works if that is all the project shows. Create a publishable key when the dashboard offers one. Supabase is retiring the anon JWT in early 2027.

Do not copy the secret key (`sb_secret_...`) or the legacy `service_role` key. Those skip row level security. Anyone who decompiles the APK can read whatever you ship inside it, so only the publishable key belongs there.

## 4. Run the schema once

1. Open **SQL Editor → New query**.
2. Paste the entire file `supabase/schema.sql`.
3. Run it. You should see success, not a row of trip data.

That file creates three tables:

| Table | What it holds |
|---|---|
| `trips` | Trip id, 6-character invite code, and who created it. A joiner is not a member yet, so this lookup cannot live only inside `sync_records` or row level security would hide the code. |
| `trip_members` | Which signed-in user belongs to which trip, plus the display name they typed. |
| `sync_records` | One JSON row per trip, traveler, activity, expense, and the other kinds the phone syncs. |

It also:

- Turns on row level security. `trips` has no policy, so the publishable key cannot list invite codes. `create_trip` and `join_trip` are security-definer functions: they run with the rights of the function owner, after checking the code format and that someone is signed in.
- Lets a member read and write `sync_records` for their trips. Organizer-only vault rows (`kind = vault_item` and `visibility = organizer`) are limited to `trips.created_by`.
- Adds `sync_records` to the `supabase_realtime` publication so a change on one phone wakes the other.

If the realtime line errors, open **Database → Publications**, edit `supabase_realtime`, and include `public.sync_records`. The app still pulls every two seconds without it. Realtime only makes the other phone update sooner.

Running the file twice fails on `create table`, because the tables already exist. To start over in the SQL editor, run this, then paste `supabase/schema.sql` again:

```sql
drop table if exists public.sync_records cascade;
drop table if exists public.trip_members cascade;
drop table if exists public.trips cascade;
drop function if exists public.member_can_sync(uuid, text, jsonb);
drop function if exists public.create_trip(uuid, text);
drop function if exists public.join_trip(text, text);
```

That deletes every synced trip on the server. Phones keep their own SQLite copy.

## 5. Put the keys in `.env`

From the repo root:

```powershell
Copy-Item .env.example .env
```

Edit `.env` so it looks like this, with your values and no quotes:

```
VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_xxxxxxxx
```

`.gitignore` already ignores `.env` and keeps `.env.example` (the empty template). `git status` must not list `.env`.

Vite reads that file when it starts and inlines any `VITE_` variable into the JavaScript bundle. A dev server that is already running will not see the new file. Stop it and start again.

The same `.env` has to be present for a release build. `npm run android:build` bakes the URL and key into the APK. Changing them later means building and installing again. Both demo phones need that build.

`npm run dev` in a desktop browser still will not join a trip. Join checks for the Tauri phone shell, because the trip rows live in SQLite. Use `npm run android` or the installed APK.

## 6. Check that two phones sync

1. Install the build on phone A and phone B. Both need a network. Mobile data is fine. They do not have to be on the same Wi-Fi.
2. On A, create a trip and stay on that screen until the status line says **Synced**. That registers the invite code and uploads the trip row.
3. On B, open Join, type the 6-character code and a name. The trip downloads, and B adds itself as a traveler. A should show that name within a couple of seconds.
4. Add an expense on A. It shows up on B.
5. Turn on airplane mode on A, edit something, and confirm the status line says **Offline** with a pending count. Turn the network back on. The count clears and B catches up.

In the Supabase dashboard, **Authentication → Users** shows two anonymous users after step 3. **Table Editor → sync_records** shows rows. You should not need the service role to see them when you are logged into the dashboard as the project owner.

## When something fails

| What you see | What to fix |
|---|---|
| **Offline**, and Join says "Sync is not set up on this phone yet." | `.env` was empty or missing when this APK was built. Fill it in and rebuild. Extra spaces are trimmed; quotes are not. |
| "Could not sign in. In the Supabase project, turn on anonymous sign-ins." | Anonymous sign-ins are off, or new sign-ups are off. See section 2. |
| "Needs internet to join." | That phone is offline. Creating and editing a trip you already have still works. |
| "That code is not on the server yet." | A has not uploaded. Open the trip on A while it is online and wait for **Synced**. The code on the phone and the code in `trips.invite_code` have to match. |
| "That code is registered, but the trip has not uploaded yet." | `create_trip` ran and the trip row did not. Leave A online and try Join again. |
| "Could not reach the server. Your trips on this phone are unchanged." | The project is paused, the URL is wrong, or the network blocked it. Open the dashboard, wait until it is healthy, and retry. Local trips are still on the phone. |
| SQL editor: `relation "trips" already exists` | The schema was already applied. Use the drop script in section 4 only if you mean to wipe server data. |
| The other phone updates only after a few seconds | Realtime is off. The two-second pull still works. Add `sync_records` to the `supabase_realtime` publication if you want it faster. |
| Sign-in fails after many reinstalls | The anonymous sign-in rate limit (30 per hour per IP) was hit. Wait, or stop wiping the app. |

## What to say if a judge asks

**The public key only tells Supabase which project this app belongs to. It does not tell it which person is holding the phone.** The first time the app goes online it signs in without an email or a password and keeps that identity. After that, the online locks check "is this phone on this trip?" A phone that has not joined cannot read the trip. Creating a trip and joining with a code are the two doors that open before you are a member. They still require a signed-in phone and a 6-character code.

How two offline edits get merged is in `docs/explain/phase-8.md`. A short script for the rest of the code is `docs/explain/how-the-code-works.md`.
