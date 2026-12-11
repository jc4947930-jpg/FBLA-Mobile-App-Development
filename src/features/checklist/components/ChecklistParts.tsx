import type { ChecklistItem, Member } from "../../../domain";
import { checklistPercent } from "../../../services/checklist";
import { secondaryButton } from "../../itinerary/components/Field";

export function ProgressRing({ done, total }: { done: number; total: number }) {
  const percent = checklistPercent(done, total);
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const filled = (percent / 100) * circumference;
  return (
    <div
      className="flex items-center gap-3"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={`${percent}% of the checklist is done`}
    >
      {/* The sentence carries the percent so it scales with the system font. The ring is the same number. */}
      <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true" className="text-slate-900">
        <circle cx="36" cy="36" r={radius} fill="none" stroke="currentColor" strokeWidth="8" opacity="0.25" />
        <circle
          cx="36"
          cy="36"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeDasharray={`${filled} ${circumference - filled}`}
          transform="rotate(-90 36 36)"
        />
        <text x="36" y="41" textAnchor="middle" fontSize="14" fill="currentColor">
          {percent}%
        </text>
      </svg>
      <p className="text-base">
        {done} of {total} done ({percent}%)
      </p>
    </div>
  );
}

export function ItemGroup({
  title,
  items,
  members,
  busy,
  onChange,
  onRemove,
}: {
  title: string;
  items: ChecklistItem[];
  members: Member[];
  busy: boolean;
  onChange: (item: ChecklistItem, patch: { done?: boolean; assigneeMemberId?: string | null }) => void;
  onRemove: (id: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.id} className="flex flex-col gap-2 border-b border-slate-300 pb-3">
            <label className="flex min-h-12 items-center gap-3 text-base">
              <input
                type="checkbox"
                checked={item.done}
                aria-label={`${item.text} done`}
                onChange={() => onChange(item, { done: !item.done })}
              />
              <span>{item.text}</span>
            </label>
            <label htmlFor={`assign-${item.id}`} className="text-base font-medium">
              Assign {item.text}
            </label>
            <select
              id={`assign-${item.id}`}
              className="min-h-12 rounded-md border border-slate-400 bg-white px-3 text-base"
              value={item.assigneeMemberId ?? ""}
              disabled={busy}
              onChange={(event) => onChange(item, { assigneeMemberId: event.target.value || null })}
            >
              <option value="">Unassigned</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.displayName}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={secondaryButton}
              disabled={busy}
              aria-label={`Delete ${item.text}`}
              onClick={() => onRemove(item.id)}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
