# Dev Log
<!-- Append 3-6 lines per completed task: date, what changed, why, what was hard. -->

2026-12-10 — Phase 2 data layer. Added `001_init.sql` (every table from the architecture doc, integer cents, sync columns, indexes on `trip_id` and `updated_at`). `db.ts` opens `sqlite:tagalong.db`; the Rust SQL plugin applies that file inside `Database.load` because sqlx wraps each migration in a transaction and records it in `_sqlx_migrations`. The JavaScript plugin API cannot hold a transaction across its connection pool.

Repositories for trips, members, activities, expenses and shares, checklist, feed, and polls. Every write sets `updated_at` and `dirty = 1`. Vitest covers an in-memory fake, including the Colorado Spring Break seed (4 travelers, 8 activities with one overlap, 8 expenses, 6 checklist items, 5 feed posts). Settings → “Load demo trip” calls that seed. A Rust test closes the SQLite file and reopens it to prove the rows are still there.

Hard part: plugin-sql has no transaction command (plugins-workspace #886), so migrations had to go through the Rust migrator, and an expense plus its shares are still sequential writes until Phase 5.
