import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { ChecklistGroup, ValidationIssue } from "../../../domain";
import { mineOnly } from "../../../services/checklist";
import { Field, primaryButton, secondaryButton, textLink } from "../../itinerary/components/Field";
import { useChecklist } from "../hooks/useChecklist";
import { ItemGroup, ProgressRing } from "./ChecklistParts";

export function ChecklistScreen() {
  const { tripId } = useParams();
  if (!tripId) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold">Checklist</h1>
        <p className="text-base">That checklist link is missing an id.</p>
        <Link className={textLink} to="/">
          Back to trips
        </Link>
      </main>
    );
  }
  return <LoadedChecklist tripId={tripId} />;
}

function LoadedChecklist({ tripId }: { tripId: string }) {
  const checklist = useChecklist(tripId);
  const snapshot = checklist.snapshot;
  const [text, setText] = useState("");
  const [group, setGroup] = useState<ChecklistGroup>("packing");
  const [assigneeId, setAssigneeId] = useState("");
  const [mine, setMine] = useState(false);
  const me = snapshot?.members.find((member) => member.isMe) ?? null;
  const shown = snapshot && mine && me ? mineOnly(snapshot.items, me.id) : (snapshot?.items ?? []);
  const done = snapshot?.items.filter((item) => item.done).length ?? 0;
  const total = snapshot?.items.length ?? 0;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
      {checklist.status === "loading" ? <p className="text-base">Loading the checklist…</p> : null}
      {checklist.status === "unavailable" ? (
        <p className="text-base">Open Tagalong on the phone to open this checklist.</p>
      ) : null}
      {checklist.status === "missing" ? <p className="text-base">That trip is not on this phone.</p> : null}
      {checklist.status === "error" ? (
        <p className="text-base" aria-live="polite">
          {checklist.error}
        </p>
      ) : null}
      {checklist.status === "ready" && snapshot ? (
        <>
          <h1 className="text-2xl font-semibold">{snapshot.trip.name} checklist</h1>
          <ProgressRing done={done} total={total} />
          <button
            type="button"
            className={secondaryButton}
            aria-pressed={mine}
            onClick={() => setMine((current) => !current)}
          >
            Mine
          </button>
          {mine ? <p className="text-base">Showing items assigned to you.</p> : null}
          {total === 0 ? (
            <p className="text-base">Nothing to pack or do yet. Add the first item below.</p>
          ) : null}
          {total > 0 && shown.length === 0 ? (
            <p className="text-base">Nothing on this list is assigned to you.</p>
          ) : null}
          <ItemGroup
            title="Packing"
            items={shown.filter((item) => item.group === "packing")}
            members={snapshot.members}
            busy={checklist.busy}
            onChange={(item, patch) => void checklist.change(item, patch)}
            onRemove={(id) => void checklist.remove(id)}
          />
          <ItemGroup
            title="To-do"
            items={shown.filter((item) => item.group === "todo")}
            members={snapshot.members}
            busy={checklist.busy}
            onChange={(item, patch) => void checklist.change(item, patch)}
            onRemove={(id) => void checklist.remove(id)}
          />
          <form
            className="flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void checklist.add({ text, group, assigneeMemberId: assigneeId || null }).then((saved) => {
                if (saved) setText("");
              });
            }}
          >
            <Field
              id="checklist-text"
              label="Item"
              value={text}
              error={issue(checklist.issues, "text")}
              onChange={(value) => {
                setText(value);
                checklist.resetMessages();
              }}
            />
            <label htmlFor="checklist-group" className="text-base font-medium">
              Group
            </label>
            <select
              id="checklist-group"
              className="min-h-12 rounded-md border border-slate-400 bg-white px-3 text-base"
              value={group}
              aria-describedby="checklist-group-error"
              onChange={(event) => setGroup(event.target.value === "todo" ? "todo" : "packing")}
            >
              <option value="packing">Packing</option>
              <option value="todo">To-do</option>
            </select>
            <p id="checklist-group-error" className="min-h-6 text-base" aria-live="polite">
              {issue(checklist.issues, "group")}
            </p>
            <label htmlFor="checklist-assignee" className="text-base font-medium">
              Assign
            </label>
            <select
              id="checklist-assignee"
              className="min-h-12 rounded-md border border-slate-400 bg-white px-3 text-base"
              value={assigneeId}
              aria-invalid={issue(checklist.issues, "assigneeMemberId") ? true : undefined}
              aria-describedby="checklist-assignee-error"
              onChange={(event) => {
                setAssigneeId(event.target.value);
                checklist.resetMessages();
              }}
            >
              <option value="">Unassigned</option>
              {snapshot.members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.displayName}
                </option>
              ))}
            </select>
            <p id="checklist-assignee-error" className="min-h-6 text-base" aria-live="polite">
              {issue(checklist.issues, "assigneeMemberId")}
            </p>
            <button type="submit" className={primaryButton} disabled={checklist.busy}>
              Add item
            </button>
          </form>
          <p className="min-h-6 text-base" aria-live="polite">
            {checklist.actionError}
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
