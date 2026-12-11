import { Link, useParams } from "react-router-dom";
import { useItinerary } from "../hooks/useItinerary";
import { activityWarnings, conflictSummary, costLabel, dayLabel, tripDays } from "../planModel";
import { ActivityForm } from "./ActivityForm";
import { secondaryButton, textLink } from "./Field";
import { PollSection } from "./PollSection";

export function PlanScreen() {
  const { tripId } = useParams();
  if (!tripId) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold">Plan</h1>
        <p className="text-base">That plan link is missing an id.</p>
        <Link className={textLink} to="/">
          Back to trips
        </Link>
      </main>
    );
  }
  return <LoadedPlan tripId={tripId} />;
}

function LoadedPlan({ tripId }: { tripId: string }) {
  const plan = useItinerary(tripId);
  const snapshot = plan.snapshot;
  const days = snapshot ? tripDays(snapshot.trip.startDate, snapshot.trip.endDate) : [];
  const summary = snapshot
    ? conflictSummary(snapshot.conflicts, snapshot.activities, snapshot.members)
    : null;
  const activities = snapshot
    ? snapshot.activities
        .filter((activity) => activity.day === plan.selectedDay)
        .slice()
        .sort((a, b) => a.startTime.localeCompare(b.startTime) || a.title.localeCompare(b.title))
    : [];

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
      {plan.status === "loading" ? <p className="text-base">Loading the plan…</p> : null}
      {plan.status === "unavailable" ? (
        <p className="text-base">Open Tagalong on the phone to open this plan.</p>
      ) : null}
      {plan.status === "missing" ? <p className="text-base">That trip is not on this phone.</p> : null}
      {plan.status === "error" ? (
        <p className="text-base" aria-live="polite">
          {plan.error}
        </p>
      ) : null}
      {plan.status === "ready" && snapshot ? (
        <>
          <h1 className="text-2xl font-semibold">{snapshot.trip.name}</h1>
          <p className="text-base">{snapshot.trip.destination}</p>
          <div role="status" aria-live="polite">
            {summary ? (
              <p className="border border-slate-900 bg-white p-3 text-base">
                <span aria-hidden="true">⚠ </span>
                {snapshot.conflicts.length === 1 ? "Conflict" : `${snapshot.conflicts.length} conflicts`}: {summary}
              </p>
            ) : null}
          </div>
          <div role="tablist" aria-label="Trip days" className="flex flex-wrap gap-2">
            {days.map((day) => (
              <button
                key={day}
                type="button"
                role="tab"
                aria-selected={day === plan.selectedDay}
                className={
                  day === plan.selectedDay
                    ? "inline-flex min-h-12 min-w-12 items-center justify-center px-3 text-base font-semibold underline"
                    : "inline-flex min-h-12 min-w-12 items-center justify-center px-3 text-base"
                }
                onClick={() => plan.setSelectedDay(day)}
              >
                {dayLabel(day)}
              </button>
            ))}
          </div>
          {activities.length === 0 ? <p className="text-base">No activities this day. Add one.</p> : null}
          <ul role="tabpanel" className="flex flex-col gap-3">
            {activities.map((activity) => {
              const warnings = activityWarnings(
                activity.id,
                snapshot.conflicts,
                snapshot.activities,
                snapshot.members,
              );
              const names = activity.attendeeIds
                .map((id) => snapshot.members.find((member) => member.id === id)?.displayName ?? "a traveler")
                .join(", ");
              const cost = costLabel(activity.estCostCents, snapshot.trip.currency);
              return (
                <li key={activity.id} className="flex flex-col gap-2 border border-slate-400 bg-white p-3">
                  <h2 className="text-base font-semibold">
                    {activity.startTime}–{activity.endTime} {activity.title}
                  </h2>
                  <p className="text-base">{activity.location}</p>
                  {activity.notes ? <p className="text-base">{activity.notes}</p> : null}
                  <p className="text-base">{names || "No attendees yet."}</p>
                  {cost ? <p className="text-base">{cost}</p> : null}
                  {warnings.map((warning) => (
                    <p key={warning} className="text-base">
                      <span aria-hidden="true">⚠ </span>
                      {warning}
                    </p>
                  ))}
                  {activity.location.trim() ? (
                    <button type="button" className={secondaryButton} onClick={() => plan.maps(activity.location)}>
                      Open {activity.location} in Maps
                    </button>
                  ) : null}
                  <button type="button" className={secondaryButton} onClick={() => plan.openEdit(activity)}>
                    Edit {activity.title}
                  </button>
                  <button type="button" className={secondaryButton} onClick={() => plan.remove(activity.id)}>
                    {plan.pendingDelete === activity.id
                      ? `Confirm delete ${activity.title}`
                      : `Delete ${activity.title}`}
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" className={secondaryButton} onClick={plan.openAdd}>
            Add activity
          </button>
          {plan.form ? (
            <ActivityForm
              heading={plan.editingId ? "Edit activity" : "Add activity"}
              value={plan.form}
              days={days}
              members={snapshot.members}
              issues={plan.issues}
              formError={plan.formError}
              busy={plan.busy}
              onChange={plan.setForm}
              onCancel={plan.cancelForm}
              onSubmit={plan.submit}
            />
          ) : null}
          <PollSection
            polls={snapshot.polls}
            meId={plan.me?.id ?? null}
            isOrganizer={plan.isOrganizer}
            issues={plan.pollIssues}
            formError={plan.pollError}
            busy={plan.busy}
            onCreate={plan.addPoll}
            onVote={plan.vote}
            onUseWinner={plan.useWinner}
          />
        </>
      ) : null}
      <p className="min-h-6 text-base" aria-live="polite">
        {plan.notice}
      </p>
      <Link className={textLink} to={tripId ? `/trips/${tripId}` : "/"}>
        Back to trip
      </Link>
    </main>
  );
}
