# 05 — Judge Docs, Presentation, and Competition Checklist

## A. "Tangible planning documents" (10 pts)
**The team creates these for real.** Cursor can draft structure, but the content must come from your actual interviews, sketches, and decisions. Keep them in `docs/planning/` and as printed copies (show judges, take them back).

| Document | Contents |
|---|---|
| `01-problem-and-users.md` | Problem statement, 3 personas, 5 short interviews with people who've planned group trips (quotes + takeaways) |
| `02-requirements.md` | Features as user stories with priority (MoSCoW), mapped to the topic keywords |
| `03-user-journey.md` | Journey map: create → invite → plan → spend → travel → recap, with pain points and how Tagalong helps. Include the diagram |
| `04-wireframes/` | Paper sketches (photographed) + Figma/low-fi screens. Keep the originals |
| `05-architecture.md` | Export of the layered diagram + data model (ER diagram) |
| `06-sprint-board.png` | Screenshot of GitHub Projects Kanban over time |
| `07-test-plan.md` | Manual test script, device matrix, bugs found/fixed, accessibility audit |
| `08-ux-rationale.md` | Why each design decision (bottom nav, color+emoji identity, Today mode, conflict radar), plus accessibility features |
| `CREDITS.md` | Every library, font, icon, image, code snippet: name, version, license, URL, usage |
| `README.md` (repo root) | What it is, how to build/run, how to install the APK, folder map, key decisions, known limits |

Use industry terms in your explanation (these are in the "Exceeds" band): *user stories, MoSCoW prioritization, personas, journey mapping, wireframes, sprints/Kanban, MVP, iteration, repository pattern, MVVM, offline-first, last-write-wins, RLS, test pyramid.*

## B. 7-minute presentation (rehearse until it is boringly reliable)
Assign each section to a presenter; everyone speaks; hand off on a sentence, not a pause.

| Time | Section | Rubric lines served |
|---|---|---|
| 0:00–0:45 | **Hook + problem** (30-second story of a chaotic group trip; the topic question) | Organized/logical, confidence |
| 0:45–1:45 | **Planning process** (personas, interviews, journey map, sprint board; show printed docs) | Planning process |
| 1:45–2:30 | **UX rationale + accessibility** (journey, why bottom nav/Today mode, color+emoji, text scaling, TalkBack labels) | UX design, intuitive UI, icons |
| 2:30–5:15 | **Live demo, one story:** create trip → invite (WhatsApp, phone B joins) → add activity, conflict radar fires → add expense, settle up → poll vote synced → switch to Today → share Recap | Addresses all prompt parts, functionality, social, validation |
| 5:15–6:15 | **Under the hood:** architecture diagram; Rust settle-up algorithm; syntactic vs semantic validation (type a bad value live); offline-first sync; data security | Architecture, classes/modules, validation, data handling |
| 6:15–6:45 | **Documentation + credits:** show README, CREDITS.md, source tree | Documentation/copyright |
| 6:45–7:00 | **Close:** answer the topic question in one sentence | Delivery |

Time targets: finish at **6:40**. The one-minute warning comes at 6:00. Practice cutting the demo to 2:00 if you are behind.

### Demo script (one trip, same data every time)
1. Cold launch → first-run walkthrough (skip quickly; mention it).
2. Create "Colorado Spring Break" → organizer name.
3. Invite → tap WhatsApp → show the prefilled message. (Phone B: open the Join screen, **type** the code.)
4. Phone B appears in the member list (sync). Add an activity on B; it appears on A.
5. Create a conflicting activity → Conflict radar banner → fix it.
6. Add a $120 dinner paid by A, split equally between 4 → Budget → Settle up shows fewest payments.
7. Create a poll; vote from both phones; turn the winner into an activity.
8. Type an invalid expense (custom split ≠ total) → semantic error message.
9. Start trip → Today tab "Up next".
10. Complete trip → Recap card → share to Instagram/Messages.

### Backup plans (decide these in advance)
- **No Wi-Fi:** demo runs offline; sync segment is told with the seeded "second traveler" data, or use one phone's hotspot if staff allow (hotspot counts as a device: stay within 3).
- **App crash:** reinstall-free recovery: "Load demo trip" in Settings restores the story in one tap.
- **Phone mirroring fails:** hold the phone for judges and narrate; keep scrcpy command in your notes.
- **Prerecorded demo video:** keep one on the laptop as an absolute last resort and say so honestly. It doesn't replace the live demonstration that the rules require.

## C. Q&A prep (3 minutes)
Everyone must be able to answer, in 30 seconds each:
1. Why Tauri/Rust instead of native Kotlin/Swift or Flutter? (shared web UI skills, small binary, Rust safety, plugin system; tradeoffs: WebView performance, smaller mobile plugin ecosystem)
2. How does the settle-up algorithm work and why is it correct?
3. What happens when two people edit the same item offline?
4. How do you protect user data? What data do you *not* collect?
5. How is input validated, and why both layers?
6. How did you test? What bugs did you find?
7. How would it scale to 10,000 users? What would you change?
8. What would you build next?
9. Which parts did each teammate build? (Be specific and honest.)
10. How did you use AI tools, if permitted? (Answer honestly, and explain the code yourself.)
Cursor will add 5 more per phase in `docs/explain/`.

## D. Delivery coaching (30 of the 110 points)
Four named skills: **confidence, poised body language, engaging eye contact, effective voice projection**. Rehearse standing at a small table, a ~10'×10' space, with two people watching your hands, not your slides. Record rehearsals on your own devices for practice (never record other teams or at the event). Peer-score with the real rating sheet.

## E. Protocol checklist (10 points + penalties)
- [ ] Max three devices, laptop-sized screens or smaller, no projector, no external speakers (prelims).
- [ ] Full battery on every device; no wall power available.
- [ ] Set-up in 3 minutes, silent toward judges; presentation starts the moment set-up ends.
- [ ] No QR/link clicking by judges; nothing left behind; no food/animals.
- [ ] FBLA Dress Code met; arrive early; photo ID and name badge.
- [ ] Final round: bring your own HDMI adapter (projector, screen, and power are provided).
- [ ] Every teammate speaks and demonstrates.

## F. Pre-competition checklist
- [ ] Release APK installed on 2+ phones, clean install tested this week.
- [ ] Demo trip loads in one tap; full script ran 3× without error.
- [ ] Airplane-mode run-through passes.
- [ ] Printed: planning docs, architecture diagram, CREDITS, one-page README.
- [ ] Laptop tabs open: README, CREDITS.md, source tree, architecture diagram.
- [ ] scrcpy (or emulator) tested on the laptop **on battery**.
- [ ] Written reply from event staff/state leader on framework + AI-tool questions.
- [ ] Self-scored with the official rating sheet; weakest rows fixed.

## G. Self-score template
Copy the rating sheet rows into a table; each teammate scores a rehearsal; average; fix the lowest three rows before the next rehearsal.
