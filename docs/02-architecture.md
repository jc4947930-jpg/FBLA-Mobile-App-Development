# 02 — Architecture

## Patterns we name (and can defend to judges)
1. **Layered architecture:** UI → features (hooks/stores) → services → repositories → Tauri commands/SQLite.
2. **Repository pattern:** the app talks to interfaces (`TripRepository`, `ExpenseRepository`, ...). Implementations: `Sqlite*Repository` (default) and a sync layer that mirrors changes to Supabase.
3. **MVVM:** React components are the View; feature hooks (`useItinerary`, `useBudget`) are the ViewModel; domain types + repositories are the Model.
4. **Unidirectional data flow:** user action → store action → repository write → store state → UI re-render.
5. **Offline-first with a sync queue:** SQLite is the source of truth; changes are marked dirty and pushed when online; last-write-wins per row using `updated_at`.
6. **Plugin architecture:** native capabilities (SQL, deep links, share, notifications) are Tauri plugins behind small service wrappers.
7. **Pure domain core in Rust:** settlement and conflict algorithms are pure functions with unit tests.

## Diagram
```
 ┌────────────────────────── WebView (React + TS) ──────────────────────────┐
 │  ui/ (components)                                                        │
 │    ↓ props/events                                                        │
 │  features/<name>/ (hooks = ViewModels, Zustand stores)                   │
 │    ↓                                                                     │
 │  services/ (typed wrappers: invokeCmd, share, deepLink, notifications)   │
 │    ↓                                                                     │
 │  data/repositories/ (interfaces + Sqlite impl) + data/sync/ (queue)      │
 └───────────┬──────────────────────────────────────────────┬──────────────┘
             │ invoke()                                     │ plugin-sql
 ┌───────────▼───────────── Rust core (src-tauri) ──────────▼──────────────┐
 │ commands/  → domain/ (settle.rs, conflicts.rs, validate.rs, vault.rs)    │
 │ plugins: sql, deep-link, opener, notification, sharesheet / social-intent│
 └──────────────────────────────────────────────────────────────────────────┘
                              │ (optional, when online)
                        Supabase (RLS)
```

## Folder structure
```
tagalong/
  AGENTS.md
  docs/                    # these docs + CREDITS.md, DEV-LOG.md, explain/, planning/
  src/
    app/                   # router, providers, error boundary, onboarding gate
    ui/                    # Button, Field, Card, Sheet, Toast, EmptyState, Avatar, BottomNav
    features/
      trips/  itinerary/  budget/  feed/  checklist/  vault/  today/  recap/  share/  settings/
        components/  hooks/  store.ts  schema.ts  index.ts
    domain/                # TS types shared across features (Trip, Member, Activity, Expense...)
    data/
      db.ts                # opens SQLite, runs migrations
      migrations/          # 001_init.sql, 002_...
      repositories/        # interfaces + sqlite implementations
      sync/                # queue.ts, supabaseClient.ts, merge.ts
    services/              # tauriCommands.ts, share.ts, deepLinks.ts, notify.ts
    lib/                   # result.ts, ids.ts, dates.ts, money.ts, a11y.ts
  src-tauri/
    src/
      lib.rs               # plugin + command registration
      commands/            # settle.rs, conflicts.rs, validate.rs, vault.rs (stretch)
      domain/              # pure logic + tests
    capabilities/          # permissions for plugins
```

## Data model (SQLite, v1)
All ids are UUID v4 text. Every table has `created_at`, `updated_at` (ISO UTC), `deleted_at` (nullable, soft delete), and `dirty` (0/1) for sync.

| Table | Key columns |
|---|---|
| `trips` | id, name, destination, start_date, end_date, currency, status (`planning`/`active`/`completed`), invite_code, cover_emoji |
| `members` | id, trip_id, display_name, role (`organizer`/`traveler`), color_token, is_me |
| `activities` | id, trip_id, day (date), start_time, end_time, title, location, notes, est_cost_cents, created_by |
| `activity_attendees` | activity_id, member_id |
| `polls` | id, trip_id, question, closes_at, created_by |
| `poll_options` | id, poll_id, label, activity_draft_json |
| `poll_votes` | poll_id, option_id, member_id |
| `expenses` | id, trip_id, title, amount_cents, currency, paid_by_member_id, expense_date, category, split_mode (`equal`/`custom`/`percent`) |
| `expense_shares` | expense_id, member_id, share_cents |
| `settlements` | id, trip_id, from_member_id, to_member_id, amount_cents, settled_at |
| `checklist_items` | id, trip_id, text, group (`packing`/`todo`), assignee_member_id, done |
| `feed_posts` | id, trip_id, author_member_id, kind (`announcement`/`update`/`poll_ref`), body |
| `vault_items` | id, trip_id, label, body_encrypted (blob/text), visibility (`all`/`organizer`) |
| `sync_state` | key, value (e.g. `last_pulled_at`, `device_id`) |

**Money rule:** store integer cents. Never floats. One currency per trip.

## Validation design
| Layer | Tool | Examples |
|---|---|---|
| **Syntactic** (instant, in-form) | Zod schemas in `features/*/schema.ts` | Name 1–60 chars, amount is a positive number with ≤2 decimals, date format, HH:mm format, invite code `^[A-Z0-9]{6}$` |
| **Semantic** (domain rules, authoritative) | Rust `validate.rs` via `invoke` | End date ≥ start date; activity inside trip dates; end time after start time; custom splits sum **exactly** to the amount; payer is a trip member; vote only once per poll |

Both layers return the same `ValidationIssue { field, code, message }` shape so forms show errors uniformly.

## Rust commands (pure, tested)
- `settle_up(expenses, shares, settlements) -> Vec<Transfer>`: compute each member's net balance, then greedily match the largest creditor with the largest debtor to minimize the number of payments. Deterministic, unit-tested, handles rounding by assigning leftover cents to the payer.
- `find_conflicts(activities, attendees) -> Vec<Conflict>`: overlapping time ranges for a shared member on the same day; returns pairs + overlapping minutes.
- `validate_trip`, `validate_activity`, `validate_expense`: semantic checks above.
- Stretch `vault_encrypt/decrypt`: Argon2id key derivation from a trip passphrase + AES-256-GCM with random nonce; store `salt || nonce || ciphertext`.

## Sync design (Phase 8)
- **Identity:** Supabase anonymous auth; a device keeps its `auth.uid()`. No passwords or emails stored. Members are display names.
- **Join flow:** organizer creates trip → invite code. Traveler types the code → RPC `join_trip(code, display_name)` adds them to `trip_members`.
- **Server table (generic, simple):**
```sql
create table sync_records (
  id uuid primary key,
  trip_id uuid not null,
  kind text not null,              -- 'activity' | 'expense' | 'feed_post' | ...
  data jsonb not null,
  updated_at timestamptz not null,
  deleted boolean not null default false
);
create table trip_members (trip_id uuid, user_id uuid, primary key (trip_id, user_id));
```
- **RLS:** a user can select/insert/update `sync_records` only where `trip_id` is in their `trip_members` rows. Anon key in the client; no service key ever in the app.
- **Algorithm:** push all `dirty=1` rows; pull rows with `updated_at > last_pulled_at` for the user's trips; for conflicts, **newest `updated_at` wins**; deletes are soft. Realtime subscription triggers a pull. Everything degrades gracefully offline, with a visible "Synced / Offline — changes saved on this phone" indicator.

## Security and data handling (rubric: "Data Handling and Storage")
- Data minimization: display name only. No email, phone, GPS history, or payment details.
- Local data stays in the app sandbox. Server data protected by RLS and HTTPS.
- Soft deletes + "Delete this trip from my phone" and "Leave trip" in Settings.
- Money in integer cents; transactions for multi-row writes (an expense and its shares succeed or fail together).
- Backups/export: "Export trip as JSON" (accessibility of data).
- Stretch: encrypted vault.

## Design system tokens
Define in `tailwind.config`/CSS variables: 4 brand colors with contrast-checked text pairs, 8-pt spacing, radius scale, font scale (16/18/22/28), themes: light, dark, high-contrast. Each member gets a **color + shape/emoji** so color is never the only identifier.

## App icon
Concept: a compass-pin merged with three connected dots (the group). Create an adaptive icon (Android foreground + background layers) and reuse the same motif in the splash screen, empty states, and recap card so the "icon is integrated into app graphics." Generate sizes with `npm run tauri icon path/to/icon-1024.png`.
