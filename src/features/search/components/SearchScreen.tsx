import { Link, useParams } from "react-router-dom";
import type { SearchHit } from "../../../services/search";
import { Field, textLink } from "../../itinerary/components/Field";
import { useTripSearch } from "../hooks/useTripSearch";

const GROUPS = [
  ["activities", "Activities"],
  ["checklist", "Checklist"],
  ["feed", "Feed"],
  ["vault", "Vault"],
] as const;

export function SearchScreen() {
  const { tripId } = useParams();
  if (!tripId) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold">Search</h1>
        <p className="text-base">That search link is missing an id.</p>
        <Link className={textLink} to="/">
          Back to trips
        </Link>
      </main>
    );
  }
  return <LoadedSearch tripId={tripId} />;
}

function LoadedSearch({ tripId }: { tripId: string }) {
  const search = useTripSearch(tripId);
  const query = search.query.trim();
  const groups = GROUPS.map(([key, title]) => ({ title, hits: search.groups[key] }));
  const anyHit = groups.some((group) => group.hits.length > 0);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
      {search.status === "loading" ? <p className="text-base">Loading search…</p> : null}
      {search.status === "unavailable" ? (
        <p className="text-base">Open Tagalong on the phone to search this trip.</p>
      ) : null}
      {search.status === "missing" ? <p className="text-base">That trip is not on this phone.</p> : null}
      {search.status === "error" ? (
        <p className="text-base" aria-live="polite">
          {search.error}
        </p>
      ) : null}
      {search.status === "ready" ? (
        <>
          <h1 className="text-2xl font-semibold">{search.tripName} search</h1>
          <Field id="trip-search" label="Search this trip" value={search.query} onChange={search.setQuery} />
          {query.length === 0 ? (
            <p className="text-base">
              Type a word to search activities, the checklist, the feed, and vault labels.
            </p>
          ) : null}
          {query.length > 0 && !anyHit ? <p className="text-base">No matches.</p> : null}
          {query.length > 0
            ? groups.map((group) => <Group key={group.title} title={group.title} hits={group.hits} />)
            : null}
        </>
      ) : null}
      <Link className={textLink} to={`/trips/${tripId}`}>
        Back to trip
      </Link>
    </main>
  );
}

function Group({ title, hits }: { title: string; hits: SearchHit[] }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      {hits.length === 0 ? <p className="text-base">None</p> : null}
      <ul className="flex flex-col gap-2">
        {hits.map((hit) => (
          <li key={hit.id} className="text-base">
            {hit.label}
          </li>
        ))}
      </ul>
    </section>
  );
}
