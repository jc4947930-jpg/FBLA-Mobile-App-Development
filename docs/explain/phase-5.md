# Phase 5 — Budget

The budget screen is where the group records what was spent and who still owes whom. Open a trip and tap **Open the budget**.

## What you can do

Add an expense with a title, an amount, a date, a category, and who paid. The split is equal, custom dollar amounts, or whole percents. While you type, a line says how much is left to assign, such as "USD 5.00 left to assign" or "20% left to assign". Equal splits fill themselves. One dollar split three ways is 34 cents, 33 cents, and 33 cents: the extra cent goes to the person who paid, so the shares add up to the amount with nothing left over. Percent splits do the same once the percents add to 100.

Saving checks the form twice. Zod checks the shape (a title, a real date, an amount with at most two decimals). Rust `validate_expense` checks the meaning: the amount is greater than zero, the payer is on the trip, and the shares add up to the amount exactly. A miss of one cent is rejected. The browser preview cannot call Rust, so those same sentences are repeated in TypeScript there. The phone calls the command. On the phone, an equal or percent split is calculated again in Rust at save time, so the stored cents are the ones the tests describe.

The screen shows the total spent, and for each person what they paid and what their share of the costs is. Categories are a list with the name, the amount, and a bar. The words carry the information. The bar is only a picture of the same number.

**Settle up** lists payments such as "Sam pays Alex USD 23.40". **Mark as paid** stores that payment. The next list leaves it out. Edit or delete an expense and the list is calculated again from whatever expenses and payments are still on the trip. If nobody owes anyone, the screen says everyone is settled.

An optional trip budget is a dollar amount on this screen. Empty means no target. At 80% of that target the screen says "80% of the trip budget is used" next to a warning mark. At 100% or more it says the trip budget is used up. The progress bar has the same percent in text.

## Where the code lives

- `src-tauri/src/domain/expense.rs` is `validate_expense`.
- `src-tauri/src/domain/settle.rs` is `allocate_shares` and `settle_up`. `allocate_shares` gives leftover cents to the payer. `settle_up` builds each person's balance (paid, minus their shares, plus payments they have made, minus payments they have received) and then matches the largest creditor with the largest debtor.
- `src-tauri/src/commands/budget.rs` is the Tauri commands. They only forward into those functions.
- `src-tauri/src/db_write.rs` runs a list of statements in one sqlx transaction. `commands/write.rs` borrows the SQLite pool the SQL plugin already opened for `sqlite:tagalong.db`.
- `src/data/repositories/sqliteExpenses.ts` sends the expense insert and every share change as that one transaction.
- `src/data/migrations/002_budget_target.sql` adds `budget_target_cents` to `trips`. Null means no target.
- `src/services/budget.ts` is what the screen calls. `validateExpense` and `sharesForSave` return a `Result`. Outside the phone, validation and the split use the TypeScript copy. `settle_up` is only computed in Rust.
- `src/features/budget/components/BudgetScreen.tsx` is the view: the total, the target, the people, the category list, the settle list, and the expenses. `ExpenseForm.tsx` beside it is the add and edit form. `budgetModel.ts` is the live "left to assign" line. `hooks/useBudget.ts` loads the trip and writes changes.

## Patterns to name

**Pure domain core.** Settlement does not touch the database. The command passes in the rows. `cargo test` can prove the rules without a phone.

**Two checks.** Zod is the instant shape check. Rust is the authority for "do these shares make this amount, and is the payer on the trip?" Both use `ValidationIssue` with a `field`.

**One transaction for two tables.** An expense without its shares would show a total that nobody owes. The write either stores both or stores neither.

## Five questions a judge might ask

**1. Why must the shares add up exactly, and who gets a leftover cent?**
Money is integer cents, so $1.00 split three ways cannot be 33.333 cents. `allocate_shares` gives each person the whole cents from integer division, then adds every remaining cent to the payer. For 100 cents and three people the payer gets 34 and the others get 33. The total is 100. `validate_expense` rejects the save if the shares are off by even one cent. `settle_up` then starts from those exact shares, so the balances add up to zero.

**2. How does Settle up choose the payments, and why are there at most N−1 of them?**
Each person's balance is what they paid, minus their shares, adjusted by payments already marked. A positive balance means the group owes them. The function pairs the person owed the most with the person who owes the most, and moves the smaller of those two amounts. A tie uses the smaller member id, so the same rows always produce the same list. Each payment clears at least one person, so N people need at most N−1 payments. The tests include 2, 3, and 5 people, a case that is already settled, and a batch of random exact splits that checks the sum is zero and the payment count stays under N.

**3. What happens after Mark as paid, or after an expense is edited or deleted?**
Mark as paid inserts one row in `settlements`: who paid, who received, and how many cents. The next `settle_up` adds that amount to the payer's balance and subtracts it from the receiver's, so that payment disappears from the list. A partial payment leaves the rest. Edit and delete change the expense rows the function reads. The tests drop one expense and change a share, and the payment list changes with them. Nothing is stored as a running total that could drift.

**4. Why are the expense and its shares one database transaction?**
They are two tables. If the expense saved and the shares did not, the trip would count money that was not divided. The JavaScript SQL plugin runs each `execute` on whatever connection the pool hands out, so a BEGIN in one call and a COMMIT in the next are not one transaction. The app asks Rust to run the insert and the share rows on a single sqlx transaction, using the pool the plugin already opened. If the second statement fails, the first is rolled back. A test inserts the same expense id twice in one transaction and checks that the expenses table stays empty.

**5. How can someone tell the category totals and the budget warning without color?**
Each category is a line of text: the name and the amount, for example "Food: USD 80.00". The bar next to it is marked hidden from the screen reader. The budget warning is a warning mark plus a sentence, "80% of the trip budget is used" or "The trip budget is used up." The progress bar exposes the same percent as text. Crossing 100% replaces the 80% sentence. It does not show both.
