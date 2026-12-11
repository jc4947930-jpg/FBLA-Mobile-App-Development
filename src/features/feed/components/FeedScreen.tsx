import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { ValidationIssue } from "../../../domain";
import { feedKindLabel, QUICK_UPDATES, relativeTime } from "../../../services/feed";
import { Field, primaryButton, secondaryButton, textLink } from "../../itinerary/components/Field";
import { useFeed } from "../hooks/useFeed";

export function FeedScreen() {
  const { tripId } = useParams();
  if (!tripId) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold">Feed</h1>
        <p className="text-base">That feed link is missing an id.</p>
        <Link className={textLink} to="/">
          Back to trips
        </Link>
      </main>
    );
  }
  return <LoadedFeed tripId={tripId} />;
}

function LoadedFeed({ tripId }: { tripId: string }) {
  const feed = useFeed(tripId);
  const snapshot = feed.snapshot;
  const [body, setBody] = useState("");
  const [announcement, setAnnouncement] = useState(false);
  const me = snapshot?.members.find((member) => member.isMe) ?? null;
  const now = new Date();

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
      {feed.status === "loading" ? <p className="text-base">Loading the feed…</p> : null}
      {feed.status === "unavailable" ? (
        <p className="text-base">Open Tagalong on the phone to open this feed.</p>
      ) : null}
      {feed.status === "missing" ? <p className="text-base">That trip is not on this phone.</p> : null}
      {feed.status === "error" ? (
        <p className="text-base" aria-live="polite">
          {feed.error}
        </p>
      ) : null}
      {feed.status === "ready" && snapshot ? (
        <>
          <h1 className="text-2xl font-semibold">{snapshot.trip.name} feed</h1>
          {snapshot.posts.length === 0 ? (
            <p className="text-base">No posts yet. Post an update so the group knows where you are.</p>
          ) : null}
          <ul className="flex flex-col gap-4">
            {snapshot.posts.map((post) => {
              const author = snapshot.members.find((member) => member.id === post.authorMemberId);
              const kind = feedKindLabel(post.kind);
              return (
                <li key={post.id} className="flex flex-col gap-1 border-b border-slate-300 pb-3">
                  <p className="text-base font-medium">
                    {kind} · {author?.displayName ?? "Someone"}
                  </p>
                  <p className="text-base">{post.body}</p>
                  <time className="text-base" dateTime={post.createdAt}>
                    {relativeTime(post.createdAt, now)}
                  </time>
                  <button
                    type="button"
                    className={secondaryButton}
                    disabled={feed.busy}
                    aria-label={`Delete ${kind}: ${post.body}`}
                    onClick={() => void feed.remove(post.id)}
                  >
                    Delete
                  </button>
                </li>
              );
            })}
          </ul>
          <form
            className="flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const kind = announcement && me?.role === "organizer" ? "announcement" : "update";
              void feed.post(body, kind).then((saved) => {
                if (saved) {
                  setBody("");
                  setAnnouncement(false);
                }
              });
            }}
          >
            <Field
              id="feed-body"
              label="Update"
              value={body}
              error={issue(feed.issues, "body")}
              onChange={(value) => {
                setBody(value);
                feed.resetMessages();
              }}
            />
            {me?.role === "organizer" ? (
              <label className="flex min-h-12 items-center gap-3 text-base">
                <input
                  type="checkbox"
                  checked={announcement}
                  onChange={(event) => setAnnouncement(event.target.checked)}
                />
                Announcement
              </label>
            ) : null}
            <p className="min-h-6 text-base" aria-live="polite">
              {issue(feed.issues, "kind")}
            </p>
            <button type="submit" className={primaryButton} disabled={feed.busy}>
              Post
            </button>
          </form>
          <div className="flex flex-col gap-2">
            {QUICK_UPDATES.map((phrase) => (
              <button
                key={phrase}
                type="button"
                className={secondaryButton}
                disabled={feed.busy}
                onClick={() => void feed.post(phrase, "update")}
              >
                {phrase}
              </button>
            ))}
          </div>
          <p className="min-h-6 text-base" aria-live="polite">
            {feed.actionError}
          </p>
        </>
      ) : null}
      <Link className={textLink} to={`/trips/${tripId}`}>
        Back to trip
      </Link>
    </main>
  );
}

function issue(issues: ValidationIssue[], field: string): string {
  return issues.find((item) => item.field === field)?.message ?? "";
}
