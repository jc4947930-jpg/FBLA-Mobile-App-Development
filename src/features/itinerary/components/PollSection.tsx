import { useState } from "react";
import type { Poll, ValidationIssue } from "../../../domain";
import { messageFor, pollWinner } from "../planModel";
import { Field, primaryButton, secondaryButton } from "./Field";

export function PollSection({
  polls,
  meId,
  isOrganizer,
  issues,
  formError,
  busy,
  onCreate,
  onVote,
  onUseWinner,
}: {
  polls: Poll[];
  meId: string | null;
  isOrganizer: boolean;
  issues: ValidationIssue[];
  formError: string;
  busy: boolean;
  onCreate: (question: string, labels: string[]) => Promise<boolean>;
  onVote: (pollId: string, optionId: string) => void;
  onUseWinner: (label: string) => void;
}) {
  const [question, setQuestion] = useState("");
  const [labels, setLabels] = useState(["", ""]);

  async function submit(): Promise<void> {
    const created = await onCreate(question, labels);
    if (!created) return;
    setQuestion("");
    setLabels(["", ""]);
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Polls</h2>
      {polls.length === 0 ? <p className="text-base">No polls yet. Add one to decide as a group.</p> : null}
      {polls.map((poll) => {
        const winner = pollWinner(
          poll.options.map((option) => option.id),
          poll.votes,
        );
        const winning = poll.options.find((option) => option.id === winner);
        return (
          <article key={poll.id} className="flex flex-col gap-2 border border-slate-400 bg-white p-3">
            <h3 className="text-base font-semibold">{poll.question}</h3>
            <p className="text-base">One vote per traveler. Tap another option to change it.</p>
            {poll.options.map((option) => {
              const votes = poll.votes.filter((vote) => vote.optionId === option.id).length;
              const mine = meId !== null && poll.votes.some((vote) => vote.optionId === option.id && vote.memberId === meId);
              return (
                <div key={option.id} className="flex flex-col gap-1">
                  <button
                    type="button"
                    className={mine ? primaryButton : secondaryButton}
                    aria-pressed={mine}
                    disabled={busy || meId === null}
                    onClick={() => onVote(poll.id, option.id)}
                  >
                    {mine ? `Your vote: ${option.label}` : `Vote for ${option.label}`}
                  </button>
                  <p className="text-base">{votes === 1 ? "1 vote" : `${votes} votes`}</p>
                </div>
              );
            })}
            {winner === null ? <p className="text-base">No votes yet.</p> : null}
            {winner === "tie" ? <p className="text-base">It's a tie, so there is no winner yet.</p> : null}
            {winning && isOrganizer ? (
              <button type="button" className={secondaryButton} onClick={() => onUseWinner(winning.label)}>
                Turn winner into activity
              </button>
            ) : null}
            {winning && !isOrganizer ? (
              <p className="text-base">The organizer can turn {winning.label} into an activity.</p>
            ) : null}
          </article>
        );
      })}
      {!meId ? <p className="text-base">This phone has no traveler yet.</p> : null}
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <h3 className="text-base font-semibold">New poll</h3>
        <Field
          id="poll-question"
          label="Question"
          value={question}
          error={messageFor(issues, "question")}
          onChange={setQuestion}
        />
        {labels.map((label, index) => (
          <Field
            key={index}
            id={`poll-option-${index}`}
            label={`Option ${index + 1}`}
            value={label}
            error={messageFor(issues, `options.${index}.label`)}
            onChange={(next) => setLabels(labels.map((item, itemIndex) => (itemIndex === index ? next : item)))}
          />
        ))}
        <p className="min-h-6 text-base" aria-live="polite">
          {messageFor(issues, "options") ?? ""}
        </p>
        {labels.length < 5 ? (
          <button type="button" className={secondaryButton} onClick={() => setLabels([...labels, ""])}>
            Add option
          </button>
        ) : null}
        {labels.length > 2 ? (
          <button type="button" className={secondaryButton} onClick={() => setLabels(labels.slice(0, -1))}>
            Remove option
          </button>
        ) : null}
        <p className="min-h-6 text-base" aria-live="polite">
          {formError}
        </p>
        <button type="submit" className={primaryButton} disabled={busy || !meId}>
          Create poll
        </button>
      </form>
    </section>
  );
}
