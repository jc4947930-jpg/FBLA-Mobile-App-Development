# Phase 2 — Data layer

Tagalong now keeps trip data in a SQLite file on the phone. The screen does not talk to that file directly. A button calls a service, the service calls a repository, and the repository runs SQL. The same repository shape has a second, in-memory version used by tests, so we can prove the rules without launching the app.

## What you can do

Open **Settings** and tap **Load demo trip**. The app creates “Colorado Spring Break” (15–17 March 2027, status planning): Alex, Sam, Jordan, and Riley; eight activities across those three days; eight expenses stored as whole cents; six checklist items; five feed posts. Tapping the button again does not create a second copy.

On Tuesday, Jordan is on the Pikes Peak hike (10:00–12:00) and the Manitou Incline (11:00–12:30). Those ranges overlap. No other pair of activities shares a person and an overlapping time. Touching edges, such as an activity that ends at 12:00 and another that starts at 12:00, do not count.

Home reads the saved trips when the app opens. The file lives in the app’s config folder (`sqlite:tagalong.db`), so closing the app and opening it again shows the same trip.

## Where the code lives

- `src/data/migrations/001_init.sql` is the schema. Every table has `created_at`, `updated_at`, `deleted_at`, and `dirty`. Money columns are integers (cents). Tables that belong to a trip are indexed by `trip_id` and `updated_at`.
- `src-tauri/src/lib.rs` registers that file with the SQL plugin as migration version 1. sqlx runs it in a transaction and writes a row in `_sqlx_migrations`.
- `src/data/db.ts` calls `Database.load`. That is what triggers the migration. It then reads `_sqlx_migrations` and refuses to continue if version 1 is missing.
- `src/domain/index.ts` is the shared TypeScript shapes (Trip, Member, Activity, Expense, and the rest).
- `src/features/*/schema.ts` is the instant form check (Zod): name length, `YYYY-MM-DD`, `HH:mm`, invite code `^[A-Z0-9]{6}$`, and amounts with at most two decimals.
- `src/lib/result.ts` is `Result<T, E>`: either a value or an error, so callers do not throw across layers.
- `src/lib/money.ts` turns `"10.50"` into `1050` by reading the text. It never uses `parseFloat`.
- `src/lib/ids.ts` makes UUID v4 strings.
- `src/data/repositories/` is the repository interfaces, the SQLite implementations, and the in-memory fake. Insert, update, and soft-delete all set `updated_at` and `dirty = 1`.
- `src/data/seedDemoTrip.ts` fills the demo trip.
- `src/services/trips.ts` is what the screens call. Screens do not import the database.
- `src/features/settings/SettingsScreen.tsx` is the **Load demo trip** button. `src/app/HomeScreen.tsx` lists whatever is already saved.

## Patterns to name

**Repository.** The app depends on `TripRepository`, not on a particular database. Production uses SQLite. Tests use the memory fake.

**Offline-first sync flag.** SQLite is the source of truth. `dirty = 1` means “this row has not been pushed yet.” Phase 8 will clear it after a successful sync. Last-write-wins will use `updated_at`.

**Two checks.** Zod checks shape while the person is typing. Later phases add Rust checks for rules like “end date is on or after start date” and “shares add up to the total.”

## Five questions a judge might ask

**1. Why are amounts stored as cents instead of dollars?**
A dollar amount like 10.10 cannot be stored exactly in a binary float. We store `1010` (an integer). `parseCents` reads the characters before and after the decimal point and multiplies the dollars by 100. Display code builds the text from the integer, so we never round a float back into money.

**2. Why is `dirty` set on every write?**
When sync arrives, the phone must know which rows the server has not seen. A new or edited row is dirty until a sync marks it clean. Soft delete does the same thing: the row stays, `deleted_at` is filled in, and `dirty` is 1 so other phones can learn about the delete.

**3. Why do migrations run in Rust instead of in `db.ts`?**
`db.ts` opens the database, which is the step that applies migrations. The plugin’s JavaScript `execute` sends one statement to a pooled connection. A `BEGIN` in one call and a `COMMIT` in the next can land on different connections, so they are not a transaction. The plugin’s Rust migrator runs `001_init.sql` with sqlx, which wraps that script and the version row in one transaction. Applied versions are in `_sqlx_migrations`.

**4. How do you know the demo trip has exactly one conflict?**
A conflict is two activities on the same day whose times overlap and that share a traveler. The seed puts Jordan on Pikes Peak (10:00–12:00) and the Incline (11:00–12:30). The repository test counts shared overlaps and expects 1. An activity that ends when the next one starts does not overlap.

**5. What happens if the judge force-quits the app?**
The trip is in the SQLite file, not in React state. The next launch calls `listTrips()`, which reads that file. A Rust test does the same thing the plugin does with the schema: run `001_init.sql`, insert a trip, close the file, open it again, and read the name back.
