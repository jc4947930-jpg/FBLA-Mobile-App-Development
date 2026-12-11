import { Link, useParams } from "react-router-dom";
import type { Activity, Member } from "../../../domain";
import { secondaryButton, textLink } from "../../itinerary/components/Field";
import { TripTabs } from "../../trips/TripTabs";
import { useToday } from "../hooks/useToday";
import {
  REMINDER_EXPLANATION,
  attendeeLine,
  localDayIso,
  locationLine,
  reminderBlock,
  reminderInstant,
  timeUntilLabel,
  todaysActivities,
  upNext,
} from "../todayModel";

export function TodayScreen() {
  const { tripId } = useParams();
  if (!tripId) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold">Today</h1>
        <p className="text-base">That today link is missing an id.</p>
        <Link className={textLink} to="/">
          Back to trips
        </Link>
      </main>
    );
  }
  return <LoadedToday tripId={tripId} />;
}

function LoadedToday({ tripId }: { tripId: string }) {
  const today = useToday(tripId);
  const snapshot = today.snapshot;
  const day = snapshot ? todaysActivities(snapshot.activities, localDayIso(today.now)) : [];
  const next = upNext(day, today.now);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
      {today.status === "loading" ? <p className="text-base">Loading today…</p> : null}
      {today.status === "unavailable" ? <p className="text-base">Open Tagalong on the phone to open today.</p> : null}
      {today.status === "missing" ? <p className="text-base">That trip is not on this phone.</p> : null}
      {today.status === "error" ? (
        <p className="text-base" aria-live="polite">
          {today.error}
        </p>
      ) : null}
      {today.status === "ready" && snapshot ? (
        <>
          <h1 className="text-2xl font-semibold">{snapshot.trip.name} today</h1>
          <TripTabs tripId={snapshot.trip.id} status={snapshot.trip.status} />
          {snapshot.trip.status !== "active" ? (
            <p className="text-base">Today is available while this trip is active. Start the trip to use it.</p>
          ) : (
            <ActiveDay tripId={snapshot.trip.id} members={snapshot.members} day={day} next={next} now={today.now} today={today} />
          )}
          <Link className={textLink} to={`/trips/${snapshot.trip.id}`}>
            Back to the trip
          </Link>
        </>
      ) : null}
    </main>
  );
}

function ActiveDay({
  tripId,
  members,
  day,
  next,
  now,
  today,
}: {
  tripId: string;
  members: Member[];
  day: Activity[];
  next: Activity | null;
  now: Date;
  today: ReturnType<typeof useToday>;
}) {
  const when = next ? reminderInstant(next, now) : null;
  const blocked = reminderBlock(next, now);
  const canMap = next !== null && next.location.trim() !== "";
  return (
    <>
      <h2 className="text-lg font-semibold">Up next</h2>
      {next ? (
        <article className="flex flex-col gap-2 border border-slate-800 bg-white p-3">
          <h3 className="text-base font-semibold">{next.title}</h3>
          <p className="text-base">{timeUntilLabel(next, now)}</p>
          <p className="text-base">Location: {locationLine(next.location)}</p>
          <p className="text-base">With: {attendeeLine(next.attendeeIds, members)}</p>
          <p className="text-base">
            {next.startTime}–{next.endTime}
          </p>
        </article>
      ) : (
        <p className="text-base">Nothing else is scheduled today.</p>
      )}
      <h2 className="text-lg font-semibold">Quick actions</h2>
      <Link className={secondaryButton} to={`/trips/${tripId}/budget`}>
        Add expense
      </Link>
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void today.sendUpdate();
        }}
      >
        <label htmlFor="today-update" className="text-base font-medium">
          Post an update
        </label>
        <textarea
          id="today-update"
          value={today.updateText}
          onChange={(event) => today.setUpdateText(event.target.value)}
          aria-describedby="today-update-error"
          className="min-h-24 rounded-md border border-slate-400 bg-white px-3 py-2 text-base"
        />
        <p id="today-update-error" className="min-h-6 text-base" aria-live="polite">
          {today.updateError || today.updateNote}
        </p>
        <button type="submit" className={secondaryButton} disabled={today.busy}>
          Post update
        </button>
      </form>
      <button type="button" className={secondaryButton} disabled={today.busy || !canMap} onClick={() => next && void today.maps(next.location)}>
        Open in Maps
      </button>
      {next && !canMap ? <p className="text-base">Add a location on the plan before opening Maps.</p> : null}
      <p className="min-h-6 text-base" aria-live="polite">
        {today.mapsError}
      </p>
      <h2 className="text-lg font-semibold">Today</h2>
      {day.length === 0 ? <p className="text-base">Nothing is scheduled today. Add an activity on the Plan tab.</p> : null}
      <ol className="flex flex-col gap-3">
        {day.map((activity) => (
          <li key={activity.id} className="text-base">
            <p className="font-medium">
              {activity.startTime}–{activity.endTime} {activity.title}
              {next?.id === activity.id ? " (up next)" : ""}
            </p>
            <p>Location: {locationLine(activity.location)}</p>
            <p>With: {attendeeLine(activity.attendeeIds, members)}</p>
          </li>
        ))}
      </ol>
      <h2 className="text-lg font-semibold">Reminder</h2>
      <p className="text-base">{REMINDER_EXPLANATION}</p>
      {blocked ? <p className="text-base">{blocked}</p> : null}
      {when && next ? (
        <button type="button" className={secondaryButton} disabled={today.busy} onClick={() => void today.remind(next, when)}>
          Remind me 30 minutes before
        </button>
      ) : null}
      <p className="min-h-6 text-base" aria-live="polite">
        {today.reminderNote}
      </p>
    </>
  );
}
