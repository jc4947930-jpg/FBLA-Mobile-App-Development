import { Link } from "react-router-dom";
import { statusLabel } from "../domain/lifecycle";
import { textLink } from "../features/trips/LabeledField";
import { useSavedTrips } from "../features/trips/hooks";

export function HomeScreen() {
  const saved = useSavedTrips();

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Tagalong</h1>
      {saved.status === "unavailable" ? (
        <p className="text-base">Open Tagalong on the phone to load saved trips.</p>
      ) : null}
      {saved.status === "loading" ? <p className="text-base">Loading trips…</p> : null}
      {saved.status === "error" ? (
        <p className="text-base" role="status" aria-live="polite">
          {saved.error}
        </p>
      ) : null}
      {saved.status === "ready" && saved.trips.length === 0 ? (
        <p className="text-base">No trips on this phone yet. Create one, then read the invite code to your group.</p>
      ) : null}
      {saved.status === "ready" && saved.trips.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {saved.trips.map((trip) => (
            <li key={trip.id} className="text-base">
              <Link className={textLink} to={`/trips/${trip.id}`}>
                {`${trip.coverEmoji} ${trip.name}`}
              </Link>
              <p>
                {`${trip.destination} · ${trip.startDate} to ${trip.endDate} · ${statusLabel(trip.status)}`}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
      <Link className={textLink} to="/trips/new">
        Create a trip
      </Link>
      <Link className={textLink} to="/join">
        Join with a code
      </Link>
      <Link className={textLink} to="/settings">
        Settings
      </Link>
    </main>
  );
}
