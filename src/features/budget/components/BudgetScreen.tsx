import { Link, useParams } from "react-router-dom";
import { secondaryButton, textLink } from "../../itinerary/components/Field";
import {
  budgetWarning,
  categoryRows,
  expenseMoneyLabel,
  money,
  personRows,
  personSpendSentence,
  spentPercent,
  totalSpent,
  totalSpentSentence,
} from "../budgetModel";
import { useBudget } from "../hooks/useBudget";
import { ExpenseForm } from "./ExpenseForm";

export function BudgetScreen() {
  const { tripId } = useParams();
  if (!tripId) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold">Budget</h1>
        <p className="text-base">That budget link is missing an id.</p>
        <Link className={textLink} to="/">
          Back to trips
        </Link>
      </main>
    );
  }
  return <LoadedBudget tripId={tripId} />;
}

function LoadedBudget({ tripId }: { tripId: string }) {
  const budget = useBudget(tripId);
  const snapshot = budget.snapshot;
  const spent = snapshot ? totalSpent(snapshot.expenses) : 0;
  const target = snapshot?.trip.budgetTargetCents ?? null;
  const warning = budgetWarning(spent, target);
  const percent = target ? spentPercent(spent, target) : 0;
  const widest = snapshot ? Math.max(1, ...categoryRows(snapshot.expenses).map((row) => row.amountCents)) : 1;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
      {budget.status === "loading" ? <p className="text-base">Loading the budget…</p> : null}
      {budget.status === "unavailable" ? <p className="text-base">Open Tagalong on the phone to open this budget.</p> : null}
      {budget.status === "missing" ? <p className="text-base">That trip is not on this phone.</p> : null}
      {budget.status === "error" ? (
        <p className="text-base" aria-live="polite">
          {budget.error}
        </p>
      ) : null}
      {budget.status === "ready" && snapshot ? (
        <>
          <h1 className="text-2xl font-semibold">{snapshot.trip.name} budget</h1>
          <p className="text-base">{totalSpentSentence(spent, snapshot.trip.currency)}</p>
          <form
            className="flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              budget.saveTarget();
            }}
          >
            <label htmlFor="budget-target" className="text-base font-medium">
              Trip budget (optional)
            </label>
            <input
              id="budget-target"
              value={budget.targetText}
              inputMode="decimal"
              onChange={(event) => budget.setTargetText(event.target.value)}
              aria-describedby="budget-target-error"
              className="min-h-12 rounded-md border border-slate-400 bg-white px-3 text-base"
            />
            <p id="budget-target-error" className="min-h-6 text-base" aria-live="polite">
              {budget.targetError}
            </p>
            <button type="submit" className={secondaryButton}>
              Save budget
            </button>
          </form>
          {target !== null ? (
            <div>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.min(100, percent)}
                aria-valuetext={`${percent}% of the trip budget is used`}
                className="h-3 w-full border border-slate-800"
              >
                <div className="h-full bg-slate-900" style={{ width: `${Math.min(100, percent)}%` }} />
              </div>
              <p className="text-base">
                {percent}% of {money(target, snapshot.trip.currency)}
              </p>
              {warning === "near" ? (
                <p className="text-base">
                  <span aria-hidden="true">⚠ </span>
                  80% of the trip budget is used.
                </p>
              ) : null}
              {warning === "over" ? (
                <p className="text-base">
                  <span aria-hidden="true">⚠ </span>
                  The trip budget is used up.
                </p>
              ) : null}
            </div>
          ) : null}
          <h2 className="text-lg font-semibold">Who paid</h2>
          <ul className="flex flex-col gap-2">
            {personRows(snapshot.members, snapshot.expenses).map((row) => (
              <li key={row.member.id} className="text-base">
                {personSpendSentence(row.member.displayName, row.paidCents, row.owedCents, snapshot.trip.currency)}
              </li>
            ))}
          </ul>
          <h2 className="text-lg font-semibold">By category</h2>
          {snapshot.expenses.length === 0 ? <p className="text-base">No expenses yet. Add one to start the budget.</p> : null}
          <ul className="flex flex-col gap-2" aria-label="Spending by category">
            {categoryRows(snapshot.expenses).map((row) => (
              <li key={row.category} className="text-base">
                <span>
                  {row.category}: {money(row.amountCents, snapshot.trip.currency)}
                </span>
                <span
                  aria-hidden="true"
                  className="mt-1 block h-3 bg-slate-900"
                  style={{ width: `${Math.max(8, Math.round((row.amountCents / widest) * 100))}%` }}
                />
              </li>
            ))}
          </ul>
          <h2 className="text-lg font-semibold">Settle up</h2>
          {snapshot.transfers.length === 0 ? <p className="text-base">Everyone is settled.</p> : null}
          <ul className="flex flex-col gap-2">
            {snapshot.transfers.map((transfer) => {
              const from = nameOf(snapshot.members, transfer.fromMemberId);
              const to = nameOf(snapshot.members, transfer.toMemberId);
              const sentence = `${from} pays ${to} ${money(transfer.amountCents, snapshot.trip.currency)}`;
              return (
                <li key={`${transfer.fromMemberId}-${transfer.toMemberId}-${transfer.amountCents}`} className="flex flex-col gap-2">
                  <p className="text-base">{sentence}</p>
                  <button
                    type="button"
                    className={secondaryButton}
                    disabled={budget.busy}
                    aria-label={`Mark as paid: ${sentence}`}
                    onClick={() => budget.pay(transfer)}
                  >
                    Mark as paid
                  </button>
                </li>
              );
            })}
          </ul>
          <h2 className="text-lg font-semibold">Expenses</h2>
          <ul className="flex flex-col gap-3">
            {snapshot.expenses.map((expense) => (
              <li key={expense.id} className="flex flex-col gap-2 border border-slate-400 bg-white p-3">
                <h3 className="text-base font-semibold">
                  {expenseMoneyLabel(expense.title, expense.amountCents, snapshot.trip.currency)}
                </h3>
                <p className="text-base">
                  {expense.category} · {expense.expenseDate} · paid by {nameOf(snapshot.members, expense.paidByMemberId)}
                </p>
                <button type="button" className={secondaryButton} onClick={() => budget.openEdit(expense)}>
                  Edit {expense.title}
                </button>
                <button type="button" className={secondaryButton} onClick={() => budget.remove(expense.id)}>
                  {budget.pendingDelete === expense.id ? `Confirm delete ${expense.title}` : `Delete ${expense.title}`}
                </button>
              </li>
            ))}
          </ul>
          {budget.form ? (
            <ExpenseForm
              heading={budget.editingId ? "Edit expense" : "Add expense"}
              value={budget.form}
              members={snapshot.members}
              currency={snapshot.trip.currency}
              issues={budget.issues}
              formError={budget.formError}
              busy={budget.busy}
              onChange={budget.change}
              onCancel={budget.cancel}
              onSubmit={budget.submit}
            />
          ) : (
            <button type="button" className={secondaryButton} onClick={budget.openAdd}>
              Add expense
            </button>
          )}
          <Link className={textLink} to={`/trips/${snapshot.trip.id}`}>
            Back to the trip
          </Link>
        </>
      ) : null}
    </main>
  );
}

function nameOf(members: { id: string; displayName: string }[], id: string): string {
  return members.find((member) => member.id === id)?.displayName ?? "Someone";
}
