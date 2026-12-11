import { Link } from "react-router-dom";
import { useSavedTrips } from "../features/trips/hooks";

export function HomeScreen() {
  const saved = useSavedTrips();

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Tagalong</h1>
      {saved.status === "unavailable" ? (
        <p className="text-base">
          One trip. One plan. Everyone in sync. Trip screens land in later phases.
        </p>
      ) : null}
      {saved.status === "loading" ? <p className="text-base">Loading trips…</p> : null}
      {saved.status === "error" ? (
        <p className="text-base" role="status" aria-live="polite">
          {saved.error}
        </p>
      ) : null}
      {saved.status === "ready" && saved.trips.length === 0 ? (
        <p className="text-base">No trips on this phone yet.</p>
      ) : null}
      {saved.status === "ready" && saved.trips.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {saved.trips.map((trip) => (
            <li key={trip.id} className="text-base">
              <span className="font-semibold">{trip.name}</span>
              {` · ${trip.destination} · ${trip.startDate} to ${trip.endDate}`}
            </li>
          ))}
        </ul>
      ) : null}
      <Link className="inline-flex min-h-12 items-center text-base underline" to="/settings">
        Settings
      </Link>
    </main>
  );
}
