# AGENTS.md — Standing rules for Cursor

You are helping a high-school team build **Tagalong**, a group trip planner mobile app for the FBLA Mobile Application Development event. Read `docs/00-competition-analysis.md` and `docs/02-architecture.md` before making structural decisions. Tasks live in `docs/03-build-plan.md`.

## Stack (do not swap without asking)
- **Tauri 2** (mobile targets: Android first, iOS if a Mac is available)
- **Frontend:** React 18 + TypeScript (strict) + Vite + Tailwind CSS + React Router + Zustand + Zod + date-fns
- **Backend (on-device):** Rust commands in `src-tauri/src/`, SQLite via `tauri-plugin-sql`
- **Optional sync:** Supabase (Postgres + Realtime + RLS), added in Phase 8 only
- **Tests:** Vitest (frontend), `cargo test` (Rust)

## Architecture rules
- Layers flow one way: `ui → features (hooks/stores) → services → repositories → Tauri commands / SQLite`. UI components never import from `data/` directly.
- All storage goes through repository interfaces in `src/data/repositories/`. Never call SQL from a component.
- Pure business logic (splitting costs, conflict detection) lives in Rust (`src-tauri/src/domain/`) with a thin TypeScript wrapper in `src/services/`. Mirror simple checks in Zod for instant feedback.
- Validate input twice: **syntax** (Zod: types, lengths, formats) and **semantics** (Rust: end date after start date, splits sum to total, no overlapping activities for the same person).
- Do not use `localStorage` for trip data. Use SQLite. `localStorage` is only for UI preferences (theme, text size).

## Code quality rules
- TypeScript `strict: true`. No `any`. No unhandled promise rejections. Every Tauri `invoke` is wrapped in a service function that returns a typed `Result`.
- Files under ~250 lines; functions do one thing. Prefer small components.
- Add a short **why** comment above any non-obvious decision (students must be able to explain it to judges). No comment noise on obvious lines.
- Never commit secrets. Supabase URL/anon key go in `.env` (gitignored) with an `.env.example`.

## UX + accessibility rules (these are scored)
- Touch targets at least 48×48 px. Body text at least 16 px. Respect system font scaling.
- Color is never the only signal (pair with icon or text). Contrast ratio at least 4.5:1.
- Every icon button has an `aria-label`. Every input has a visible label and an error message region (`aria-live="polite"`).
- Provide empty states, loading states, and error states for every screen.
- Include a first-run walkthrough (3 screens max) and a Help screen: "clear instructions are provided" is a scored line.

## Documentation rules (also scored)
- Whenever you add a dependency, image, font, icon set, or code snippet from elsewhere, add a row to `docs/CREDITS.md` (name, version, license, URL, what we use it for).
- After finishing each build-plan task, append 3–6 lines to `docs/DEV-LOG.md` (date, what changed, why, what was hard).
- After finishing each **phase**, write `docs/explain/phase-N.md`: a plain-English walkthrough of what was built, which file does what, the patterns used, and **5 questions a judge might ask with short model answers**.

## Definition of done (every task)
1. `npm run check` passes (typecheck + lint + vitest + `cargo clippy` + `cargo test`). Create this script in Phase 0.
2. App launches on the Android emulator or a physical phone with no console errors.
3. New UI works with TalkBack-style labels, large font setting, and offline (airplane mode) unless the task says otherwise.
4. `docs/CREDITS.md` and `docs/DEV-LOG.md` updated.
5. Work is committed with a clear message.

## Never
- Never add a feature that isn't in the build plan without asking.
- Never require judges to scan a QR code or click a link (the rules forbid it). In-app flows must work by typing a code or tapping a button.
- Never rely on network access for the core demo path. Everything except sync must work offline.
