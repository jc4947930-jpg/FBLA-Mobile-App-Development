export const primaryButton =
  "inline-flex min-h-12 items-center justify-center rounded-md bg-slate-900 px-4 text-base text-white disabled:opacity-60";

export const secondaryButton =
  "inline-flex min-h-12 items-center justify-center rounded-md border border-slate-800 bg-white px-4 text-base text-slate-900";

export const textLink = "inline-flex min-h-12 items-center text-base underline";

export function LabeledField({
  id,
  label,
  value,
  onChange,
  error,
  type = "text",
  autoCapitalize,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: "text" | "date";
  autoCapitalize?: "characters" | "none";
  autoComplete?: string;
}) {
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-base font-medium">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        value={value}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId}
        className="min-h-12 rounded-md border border-slate-400 bg-white px-3 text-base"
      />
      <p id={errorId} className="min-h-6 text-base" aria-live="polite">
        {error ?? ""}
      </p>
    </div>
  );
}
