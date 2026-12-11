# How to explain the code

Read the **bold line** out loud. The file path under it is only for when a judge says "show me." You can explain the app without opening a file.

The longer Q&A for each feature is still in `phase-2.md` through `phase-8.md` in this folder. This page is the short version.

## The whole app, in one breath

**The trip lives on the phone. The screen does not save anything by itself. A button asks a helper. The helper checks the rules, then saves. If the phone is online, a copy goes to a shared place online so the other phones can see it. If the phone is offline, the trip stays on the phone and uploads later.**

```
Someone taps Save
  → the screen asks a helper
  → the helper checks the rules
  → the helper saves on the phone
  → if there is internet, the change is copied online
```

Say "layered" if they want the industry word. Each layer only talks to the one below it. The screen talks to a helper. The helper talks to the save code. The screen never talks to the database.

## Words they might use

| They say | Say this |
|---|---|
| Database, SQL, SQLite | The notebook saved on the phone. Closing the app does not erase the trip. |
| Supabase | The shared online copy. A second phone reads it when someone joins with a code. |
| Rust | The part of the app that checks rules and does the money math. The screens are a different language. The math stays in one place so every screen follows the same rules. |
| Sync | Copying changes between the phone and the online copy. |
| Dirty | Saved on this phone, not copied online yet. |
| Row level security | A lock on the online copy. A phone only sees trips it has joined. |

## Follow one button: saving an expense

**While you type, the form checks that the amount looks like money and the title is not empty. When you save, the phone checks the real rules: the amount is more than zero, the person who paid is on the trip, and the shares add up to the exact total. Then it saves the expense and each person's share together. If one part fails, none of it is saved. About two seconds later, if you are online, the other phones get that expense.**

If they want the pennies story: we store $10.50 as 1050 cents, a whole number. Computers are bad at decimal money, so we never store 10.50 as a decimal.

If they want settle up: the app does not save a list of "who pays whom." It looks at what everyone paid and what everyone owes, crosses off payments already marked, and pairs the person owed the most with the person who owes the most. The same expenses always give the same list.

Show me:

1. The form people see: `src/features/budget/components/ExpenseForm.tsx`
2. The helper that checks and saves: `src/services/budget.ts`
3. The money rules: `src-tauri/src/domain/expense.rs` and `src-tauri/src/domain/settle.rs`
4. Saving both pieces together: `src-tauri/src/commands/write.rs`
5. The "Synced / Offline" line: `src/features/sync/SyncChip.tsx`

## Where to point in the project

| If they say… | Point here | And say… |
|---|---|---|
| "Where does the app start?" | `src/app/` | Home screen, the list of screens, and where sync starts. |
| "Creating a trip or joining" | `src/features/trips/` | Name, dates, the 6-character code, the people on the trip. |
| "The plan" | `src/features/itinerary/` | Each day, activities, polls, and the banner when two plans overlap. |
| "Money" | `src/features/budget/` | Expenses, how a bill is split, who pays whom. |
| "Packing, messages, secrets, search" | `checklist/`, `feed/`, `vault/`, `search/` under `src/features/` | Lists, short posts, confirmation numbers, and search across the trip. |
| "The day of the trip" | `src/features/today/` and `recap/` | What is next today, and the summary card after the trip is done. |
| "The demo trip" | `src/features/settings/` and `src/data/seedDemoTrip.ts` | Settings → Load demo trip fills in Colorado Spring Break. |
| "Online or offline" | `src/features/sync/` and `src/data/sync/` | The status line, and the copy that decides which phone's edit wins. |
| "The notebook on the phone" | `src/data/` | The tables, and the only code allowed to read and write them. |
| "The strict rules" | `src-tauri/src/domain/` | Dates, overlapping plans, and the money math, with tests beside them. |
| "The online copy" | `supabase/schema.sql` | The shared tables and the locks. Setup is `docs/06-supabase-setup.md`. |

Inside a feature, `components/` is what you see and `hooks/` is what loads and saves. Judges sometimes call that MVVM: the screen is the view, the hook is the view-model, and the saved trip is the model.

## The rules, in plain language

These live in `src-tauri/src/domain/`. The screen asks for them. It does not re-decide them.

| Rule | What it means |
|---|---|
| Trip dates | The end date is the start date or a later day. |
| An activity | It falls on a day of the trip, and it ends after it starts. |
| A conflict | Two activities overlap only when they are on the same day, the times overlap, and the same person is on both. One that ends at 11:00 and one that starts at 11:00 are fine. |
| An expense | More than zero, paid by someone on the trip, and the shares add up exactly. |
| A split | Split evenly or by percent. Any leftover cent goes to the person who paid, so the shares still match the total. |
| Settle up | The shortest list of payments that makes everyone even. |

## Two checks, and why both

**The form checks the shape of what you typed, right away. The phone checks the trip rules when you save.**

Shape means: a name is not blank, a date looks like a date, a time looks like a time, a code is 6 letters or digits, money has at most two decimal places.

Trip rules mean: the end date is not before the start, two plans for the same person do not overlap, and a custom split adds up to the bill.

The error is written on that field, and a screen reader can hear it. Color is not the only signal.

## Two phones

**Each phone keeps its own copy. The online copy is the shared one. The status line says Synced, Syncing, or Offline. Offline with a number means those edits are waiting on this phone. They upload when the signal comes back.**

A cycle, about every two seconds while the app is open:

1. This phone introduces itself. No email and no password. It keeps the same identity after you close the app.
2. It uploads whatever it has not uploaded yet.
3. It downloads anything newer from the other phones.
4. If both phones changed the same thing, the later save wins. A delete counts as a save. If both copies have the same time, nothing changes.

Joining is the one step that needs internet. The other person types the 6-character code and their name. The trip downloads, and their name shows up on the first phone.

The code that talks to the online copy is one file: `src/data/sync/supabaseRemote.ts`. Everything else talks to the phone.

What gets copied, in an order that keeps a trip before its expenses: the trip, the people, activities, polls, expenses, marked payments, packing items, feed posts, and vault notes.

## What we keep

**We keep display names and the plan: dates, activities, expenses, lists, and notes. We leave out email, passwords, phone numbers, card numbers, and location history.**

A confirmation number marked "organizer only" stays with the person who created the trip. Other travelers do not see that text on their phone, and the online lock blocks it for them too.

The vault text is still saved as plain text. The column is named `body_encrypted` because encryption is a later step. Say that if a judge opens the table.

## How we know it works

**On the laptop, one command runs the automatic checks: types, style, the screen tests, and the money and conflict tests. On a phone we also try airplane mode, a bigger system font, and the screen reader.**

`npm run check` is that laptop command. It does not install the app on a phone. The phone check is something you do with the device in your hand.

## If they ask this, say this

| They ask | You say | Then open |
|---|---|---|
| Where is a trip saved? | On the phone, in a small database that stays after the app closes. | `docs/explain/phase-2.md` |
| Why not store $10.50 as 10.50? | We store 1050 cents so the total cannot drift by a fraction of a cent. | `src/lib/money.ts` |
| How does someone join? | They type a 6-character code and a name. The letters that look alike are left out of the code. | `docs/explain/phase-3.md` |
| How do you catch a double-booked person? | Same day, overlapping times, same person. Back-to-back is allowed. | `docs/explain/phase-4.md` |
| How does settle up work? | Biggest amount owed, paired with the biggest amount someone owes, until everyone is even. | `docs/explain/phase-5.md` |
| Who can see a confirmation number? | Only the organizer, if it was saved that way. | `docs/explain/phase-6.md` |
| What is Today? | The next thing on an active trip, and a summary card when the trip is over. | `docs/explain/phase-7.md` |
| What if two people edit offline? | Both saves stay on their phones. When they reconnect, the later save wins. | `docs/explain/phase-8.md` |
| What if the internet is down? | The status line says Offline. The trip is still on the phone. | `docs/06-supabase-setup.md` |
| Why is the code split into folders? | So a screen cannot skip the rules or write to the database on its own. | `docs/02-architecture.md` |
