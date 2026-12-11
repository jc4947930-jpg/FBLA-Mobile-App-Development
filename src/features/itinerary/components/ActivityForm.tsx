import type { ValidationIssue } from "../../../domain";
import { dayLabel, messageFor, type ActivityFormValue } from "../planModel";
import { Field, primaryButton, secondaryButton } from "./Field";

export function ActivityForm({
  heading,
  value,
  days,
  members,
  issues,
  formError,
  busy,
  onChange,
  onCancel,
  onSubmit,
}: {
  heading: string;
  value: ActivityFormValue;
  days: string[];
  members: { id: string; displayName: string }[];
  issues: ValidationIssue[];
  formError: string;
  busy: boolean;
  onChange: (value: ActivityFormValue) => void;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  const dayError = messageFor(issues, "day");
  const attendeeError = messageFor(issues, "attendeeIds");
  const dayChoices = value.day && !days.includes(value.day) ? [value.day, ...days] : days;

  function toggle(memberId: string): void {
    const attendeeIds = value.attendeeIds.includes(memberId)
      ? value.attendeeIds.filter((id) => id !== memberId)
      : [...value.attendeeIds, memberId];
    onChange({ ...value, attendeeIds });
  }

  return (
    <form
      className="flex flex-col gap-3 border border-slate-400 bg-white p-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <h2 className="text-lg font-semibold">{heading}</h2>
      <Field
        id="activity-title"
        label="Title"
        value={value.title}
        error={messageFor(issues, "title")}
        onChange={(title) => onChange({ ...value, title })}
      />
      <div className="flex flex-col gap-1">
        <label htmlFor="activity-day" className="text-base font-medium">
          Day
        </label>
        <select
          id="activity-day"
          className="min-h-12 rounded-md border border-slate-400 bg-white px-3 text-base"
          value={value.day}
          aria-invalid={dayError ? true : undefined}
          aria-describedby="activity-day-error"
          onChange={(event) => onChange({ ...value, day: event.target.value })}
        >
          {dayChoices.map((day) => (
            <option key={day} value={day}>
              {dayLabel(day)}
            </option>
          ))}
        </select>
        <p id="activity-day-error" className="min-h-6 text-base" aria-live="polite">
          {dayError ?? ""}
        </p>
      </div>
      <Field
        id="activity-start"
        label="Start"
        type="time"
        value={value.startTime}
        error={messageFor(issues, "startTime")}
        onChange={(startTime) => onChange({ ...value, startTime })}
      />
      <Field
        id="activity-end"
        label="End"
        type="time"
        value={value.endTime}
        error={messageFor(issues, "endTime")}
        onChange={(endTime) => onChange({ ...value, endTime })}
      />
      <Field
        id="activity-location"
        label="Location"
        value={value.location}
        error={messageFor(issues, "location")}
        onChange={(location) => onChange({ ...value, location })}
      />
      <Field
        id="activity-notes"
        label="Notes"
        value={value.notes}
        error={messageFor(issues, "notes")}
        onChange={(notes) => onChange({ ...value, notes })}
      />
      <Field
        id="activity-cost"
        label="Estimated cost (optional)"
        value={value.estCost}
        inputMode="decimal"
        error={messageFor(issues, "estCostCents")}
        onChange={(estCost) => onChange({ ...value, estCost })}
      />
      <fieldset className="flex flex-col gap-1">
        <legend className="text-base font-medium">Attendees</legend>
        {members.map((member) => (
          <label key={member.id} className="flex min-h-12 items-center gap-3 text-base">
            <input
              type="checkbox"
              className="h-6 w-6"
              checked={value.attendeeIds.includes(member.id)}
              onChange={() => toggle(member.id)}
            />
            {member.displayName}
          </label>
        ))}
        <p className="min-h-6 text-base" aria-live="polite">
          {attendeeError ?? ""}
        </p>
      </fieldset>
      <p className="min-h-6 text-base" aria-live="polite">
        {formError}
      </p>
      <button type="submit" className={primaryButton} disabled={busy}>
        Save activity
      </button>
      <button type="button" className={secondaryButton} onClick={onCancel} disabled={busy}>
        Cancel
      </button>
    </form>
  );
}
