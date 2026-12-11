import { useState } from "react";
import type { Member } from "../../domain";
import type { Result } from "../../lib/result";
import { LabeledField, secondaryButton } from "./LabeledField";
import { parseMemberName } from "./schema";

export function RosterEditor({
  members,
  onAdd,
  onRename,
  onRemove,
}: {
  members: Member[];
  onAdd: (name: string) => Promise<Result<Member, string>>;
  onRename: (memberId: string, name: string) => Promise<Result<Member, string>>;
  onRemove: (memberId: string) => Promise<Result<void, string>>;
}) {
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [errorOn, setErrorOn] = useState<"add" | "edit" | "list">("list");

  function fail(message: string, on: "add" | "edit" | "list"): void {
    setError(message);
    setErrorOn(on);
  }

  async function add(): Promise<void> {
    const parsed = parseMemberName(name);
    if (!parsed.ok) {
      fail(parsed.error[0]?.message ?? "Enter a name", "add");
      return;
    }
    const result = await onAdd(parsed.value);
    if (!result.ok) {
      fail(result.error, "add");
      return;
    }
    setName("");
    setError("");
  }

  async function save(memberId: string): Promise<void> {
    const parsed = parseMemberName(draft);
    if (!parsed.ok) {
      fail(parsed.error[0]?.message ?? "Enter a name", "edit");
      return;
    }
    const result = await onRename(memberId, parsed.value);
    if (!result.ok) {
      fail(result.error, "edit");
      return;
    }
    setEditingId(null);
    setError("");
  }

  async function remove(memberId: string): Promise<void> {
    const result = await onRemove(memberId);
    if (!result.ok) fail(result.error, "list");
    else setError("");
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">Travelers</h2>
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <LabeledField
          id="traveler-name"
          label="Traveler name"
          value={name}
          onChange={setName}
          autoComplete="name"
          error={errorOn === "add" ? error : undefined}
        />
        <button type="submit" className={secondaryButton}>
          Add traveler
        </button>
      </form>
      <p className="min-h-6 text-base" aria-live="polite">
        {errorOn === "list" ? error : ""}
      </p>
      <ul className="flex flex-col gap-3">
        {members.map((member) => {
          const role = member.role === "organizer" ? "Organizer" : "Traveler";
          const keep = member.role === "organizer" || member.isMe;
          return (
            <li key={member.id} className="flex flex-col gap-2">
              {editingId === member.id ? (
                <form
                  className="flex flex-col gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void save(member.id);
                  }}
                >
                  <LabeledField
                    id={`edit-${member.id}`}
                    label={`Name for ${member.displayName}`}
                    value={draft}
                    onChange={setDraft}
                    error={errorOn === "edit" ? error : undefined}
                  />
                  <button type="submit" className={secondaryButton}>
                    Save name
                  </button>
                </form>
              ) : (
                <p className="text-base">
                  {member.displayName} · {role}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {editingId === member.id ? (
                  <button type="button" className={secondaryButton} onClick={() => setEditingId(null)}>
                    Cancel edit
                  </button>
                ) : (
                  <button
                    type="button"
                    className={secondaryButton}
                    onClick={() => {
                      setEditingId(member.id);
                      setDraft(member.displayName);
                      setError("");
                      setErrorOn("list");
                    }}
                  >
                    {`Edit ${member.displayName}`}
                  </button>
                )}
                {keep ? null : (
                  <button type="button" className={secondaryButton} onClick={() => void remove(member.id)}>
                    {`Remove ${member.displayName}`}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
