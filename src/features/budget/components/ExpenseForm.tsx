import type { Member, ValidationIssue } from "../../../domain";
import { Field, primaryButton, secondaryButton } from "../../itinerary/components/Field";
import { messageFor, money, planShares, type ExpenseFormValue } from "../budgetModel";

const MODES = [
  ["equal", "Equal"],
  ["custom", "Custom amounts"],
  ["percent", "Percent"],
] as const;

export function ExpenseForm({
  heading,
  value,
  members,
  currency,
  issues,
  formError,
  busy,
  onChange,
  onCancel,
  onSubmit,
}: {
  heading: string;
  value: ExpenseFormValue;
  members: Member[];
  currency: string;
  issues: ValidationIssue[];
  formError: string;
  busy: boolean;
  onChange: (value: ExpenseFormValue) => void;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  const memberIds = members.map((member) => member.id);
  const plan = planShares(value, memberIds, currency);
  const sharesMessage = messageFor(issues, "shares");
  const payerError = messageFor(issues, "paidByMemberId");

  return (
    <form
      className="flex flex-col gap-3 border border-slate-400 bg-white p-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <h2 className="text-lg font-semibold">{heading}</h2>
      <Field id="expense-title" label="Title" value={value.title} error={messageFor(issues, "title")} onChange={(title) => onChange({ ...value, title })} />
      <Field
        id="expense-amount"
        label="Amount"
        value={value.amount}
        inputMode="decimal"
        error={messageFor(issues, "amount")}
        onChange={(amount) => onChange({ ...value, amount })}
      />
      <Field
        id="expense-date"
        label="Date"
        type="date"
        value={value.expenseDate}
        error={messageFor(issues, "expenseDate")}
        onChange={(expenseDate) => onChange({ ...value, expenseDate })}
      />
      <Field
        id="expense-category"
        label="Category"
        value={value.category}
        error={messageFor(issues, "category")}
        onChange={(category) => onChange({ ...value, category })}
      />
      <div className="flex flex-col gap-1">
        <label htmlFor="expense-payer" className="text-base font-medium">
          Payer
        </label>
        <select
          id="expense-payer"
          className="min-h-12 rounded-md border border-slate-400 bg-white px-3 text-base"
          value={value.payerId}
          aria-invalid={payerError ? true : undefined}
          aria-describedby="expense-payer-error"
          onChange={(event) => onChange({ ...value, payerId: event.target.value })}
        >
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.displayName}
            </option>
          ))}
        </select>
        <p id="expense-payer-error" className="min-h-6 text-base" aria-live="polite">
          {payerError ?? ""}
        </p>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-base font-medium">Split</legend>
        {MODES.map(([mode, label]) => (
          <label key={mode} className="inline-flex min-h-12 items-center gap-2 text-base">
            <input
              type="radio"
              name="split-mode"
              value={mode}
              checked={value.splitMode === mode}
              onChange={() => onChange({ ...value, splitMode: mode })}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <ul className="flex flex-col gap-2">
        {members.map((member) => {
          const share = plan.shares.find((row) => row.memberId === member.id);
          if (value.splitMode === "equal") {
            return (
              <li key={member.id} className="text-base">
                {member.displayName}: {share ? money(share.shareCents, currency) : "—"}
              </li>
            );
          }
          const field = value.splitMode === "percent" ? "percent" : "custom";
          const id = `share-${member.id}`;
          return (
            <li key={member.id}>
              <Field
                id={id}
                label={value.splitMode === "percent" ? `${member.displayName}'s percent` : `${member.displayName}'s amount`}
                value={value[field][member.id] ?? ""}
                inputMode="decimal"
                error={messageFor(issues, `share.${member.id}`)}
                onChange={(text) => onChange({ ...value, [field]: { ...value[field], [member.id]: text } })}
              />
            </li>
          );
        })}
      </ul>
      <p className="text-base" aria-live="polite">
        {sharesMessage ?? plan.label}
      </p>
      <p className="min-h-6 text-base" aria-live="polite">
        {formError}
      </p>
      <button type="submit" className={primaryButton} disabled={busy}>
        Save expense
      </button>
      <button type="button" className={secondaryButton} onClick={onCancel}>
        Cancel
      </button>
    </form>
  );
}
