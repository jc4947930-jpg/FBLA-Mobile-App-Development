# Tagalong — FBLA Mobile Application Development 2026-27

**Topic:** *Together We Go: Group Trip Planner*
**Stack:** Tauri 2 (mobile) + React + TypeScript + Rust, SQLite on-device, optional Supabase sync
**Tagline:** One trip. One plan. Everyone in sync.

> "Tagalong" is a placeholder name. Rename it (and the icon) before you present.

## How to use these docs with Cursor

1. Create an empty repo folder and copy this whole folder's contents into it (`AGENTS.md` goes in the repo root, the rest goes in `docs/`).
2. Open the folder in Cursor. Cursor reads `AGENTS.md` automatically.
3. Work through the docs **in order**. In Cursor chat, say:
   > Read AGENTS.md and docs/03-build-plan.md. Execute Phase N only. Stop when its "Done when" checks pass and summarize what you did.
4. After each phase, run the app on a real phone, commit, and read the `docs/explain/phase-N.md` file Cursor writes. Those files are your Q&A study guide.

## File map

| File | Purpose |
|---|---|
| `AGENTS.md` | Standing rules for Cursor (stack, conventions, definition of done) |
| `docs/00-competition-analysis.md` | What the guidelines + rating sheet actually require, risks, and decisions |
| `docs/01-setup.md` | Install Android/Rust toolchain, scaffold the Tauri project |
| `docs/02-architecture.md` | Layers, patterns, folder structure, data model, sync design |
| `docs/03-build-plan.md` | Phased tasks with acceptance criteria (the "execute this" doc) |
| `docs/04-social-integration.md` | Native social sharing + deep links (worth up to 5 pts, plus demo wow) |
| `docs/05-judge-docs-and-presentation.md` | Planning-doc templates, 7-minute script, demo checklist, self-score |
| `docs/06-supabase-setup.md` | Create the Supabase project, run the schema, and put the publishable key in `.env` |
| `docs/explain/how-the-code-works.md` | Plain-language script for explaining the code, with a file path under each answer |

## Read this before you start

The guidelines say only registered competitors may plan, research, prepare, and build, and that advisers and others may not assist. They don't mention AI coding tools either way, and the Honor Code is listed as required reading. **Ask your state leader or FBLA competitive events staff, in writing, whether AI coding assistants are allowed and whether you must disclose them.** Whatever the answer, judges score your Q&A and your explanation of the code, so every team member must be able to explain every file.
