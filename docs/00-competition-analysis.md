# 00 — Competition Analysis (from the 2026-27 FBLA guidelines)

## The event in one paragraph
Teams of 1–3 high-school members design and build a working mobile app for the topic **"Together We Go: Group Trip Planner"** and present it to judges: 3 min set-up (no talking to judges), **7 min presentation** (1-min warning), **3 min Q&A**. A preliminary round picks finalists; a final round decides rankings. The rating sheet totals **110 points**.

## Topic requirements
The app must help a group "organize and manage a shared trip from planning through completion" and support: **collaboration, communication, scheduling, budgeting, organization, and trip management for multiple users**. Teams choose the specific features.

## Where the 110 points are
| Area | Points | What earns the top band |
|---|---|---|
| Planning process | 10 | Explain process with industry terms **and show tangible planning documents** |
| Classes/modules/components | 5 | Expert, deliberate use |
| Mobile architectural patterns | 5 | Named, appropriate, expert use |
| Innovation & creativity | 5 | Innovative **and** creative |
| UX design (journey, rationale, accessibility) | 5 | All three highlighted |
| Intuitive UI / clear instructions | 5 | Intuitive **and** instructions provided |
| Icons/graphics | 5 | Custom icon that tells something about the app, integrated into app graphics |
| Input validation | 5 | **Syntactic and semantic** validation |
| Addresses all parts of the prompt | 10 | Fully addresses it **and the correlation is explained in the instructions** |
| Social media integration | 5 | App **works directly with** at least one social app (2+ platforms = 3–4 pts) |
| Data handling & storage | 5 | Comprehensive, secure; integrity, accessibility, protection |
| Documentation & copyright | 5 | Compelling evidence from legitimate sources |
| Delivery: organized, logical | 10 | Logical flow, well organized |
| Delivery: confidence, body language, eye contact, voice | 10 | All four, consistently |
| Q&A | 10 | Confident, clear, accurate, thoughtful |
| Guideline adherence | 10 | See protocol checklist below |

**Insight:** 40 of 110 points (36%) are delivery, Q&A, and protocols. Rehearsal is worth as much as code. Another 15 points depend on *documents and explanation* (planning, UX rationale, copyright/docs), not on features.

## Hard rules that shape the design
| Rule | Design consequence |
|---|---|
| Must run standalone with **no programming errors** | Fewer features, zero crashes. Freeze features 3 weeks before competition. |
| Must be **smartphone deployable** | Ship a signed Android APK installed on a real phone. |
| Usability and functionality **must be demonstrated** | Live demo on a real device, not just screenshots. |
| Max **3 personal devices**; no projector in prelims; judges view your screens | Plan: 1 laptop (slides + phone mirror) + 2 phones. Judges sit at a ~10'×10' table. |
| **No electricity** in prelims | Full battery on every device. Disable battery saver. Bring a charged power bank only if event staff confirm it's allowed. |
| Internet "may be unreliable" | **Offline-first.** The core demo works in airplane mode. Sync is a bonus with a fallback. |
| Judges **may not scan or click** links/QR codes | Joining a trip by typing a short code or tapping in-app. QR can appear on slides only. |
| No external speakers (prelims) | Don't rely on sound. |
| Nothing left with judges | Show printed docs, take them back. |
| Show judges (as applicable): README, source code, library/template docs, copyright/source docs | Keep these open in laptop tabs and ready in the repo: `README.md`, `docs/CREDITS.md`. |
| All team members must actively present | Split sections by person (see `05-...`). |
| 5-point penalties: dress code, lateness | Arrive early. Check the FBLA Dress Code. |
| Team members all from same chapter; only registered competitors build | See the AI note in the README. |

## Risks and decisions
1. **Platform wording.** The guidelines list "Google's Android, Apple iOS, or Microsoft Windows Phone" as the platforms. Tauri 2 builds a real Android (and iOS) app that hosts a web UI with a Rust core. State your platform as **"Android, built with Tauri 2 (Rust + WebView)"**. Ask event staff/state leader to confirm hybrid/cross-platform frameworks are acceptable, and save the reply.
2. **"Mobile app architectural patterns."** Judges may expect native-style patterns. We name and demonstrate: *Layered architecture, Repository pattern, MVVM (hooks as view-models), unidirectional data flow, offline-first with sync queue, plugin architecture (Tauri plugins).* See `02-architecture.md`.
3. **Collaboration needs more than one user.** Demo with two phones synced (allowed: up to 3 devices). Have a fallback: a seeded "second traveler" demo trip that works fully offline.
4. **Social integration is scored on "works directly with" a social app.** A plain web link doesn't qualify. Use native Android share intents targeting specific apps (see `04-...`).
5. **Scope creep kills "no programming errors."** MVP below is deliberately small. Polish > breadth.

## Product concept: Tagalong
**Problem:** Group trips run on a messy mix of group texts, spreadsheets, and screenshots. Nobody knows the plan, who paid what, or what's next.

**Solution:** One shared trip space with seven pillars that map directly to the topic's keywords:

| Topic keyword | Tagalong feature |
|---|---|
| Collaboration | Invite by code, roles (Organizer/Traveler), shared edits, activity **polls/voting** |
| Communication | Trip **feed**: announcements, polls, "I'm running late" quick updates |
| Scheduling | Day-by-day **itinerary** with time-conflict detection |
| Budgeting | **Expense tracking**, flexible splits, smart "settle up" (fewest payments) |
| Organization | Shared **checklists** (packing/to-do with assignees) + document **vault** (confirmation numbers) |
| Trip management | Trip lifecycle: **Planning → Active ("Today" mode) → Completed (Recap)** |
| Planning → completion | Shareable **Trip Recap card** with stats (days, spend, activities, miles optional) |

**Differentiators (innovation score):**
- *Fairest-split engine:* Rust min-cash-flow algorithm reduces N debts to the fewest payments.
- *Conflict radar:* flags overlapping activities and travelers double-booked.
- *Today mode:* a glanceable "what's next, where, who's with me" screen that works offline.
- *Native social:* invite and recap go straight into WhatsApp/Instagram/Messages via share intents.
- *Accessibility-first:* text scaling, high-contrast theme, screen-reader labels, color-independent status.

## MVP vs stretch
**MVP (must ship, zero crashes):** trips + members + invite code, itinerary + conflicts, expenses + settle-up, checklist, feed (local), Today mode, Recap, native share, onboarding/help, custom icon, validation, offline SQLite.
**Phase 8 (strongly recommended):** Supabase sync for real multi-device collaboration.
**Stretch:** vault encryption (AES-GCM + Argon2), scheduled reminders (notification plugin), polls with live results, light/dark/high-contrast themes, iOS build.
