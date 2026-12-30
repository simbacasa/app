"use client";

/** A short single choice shown as a row of buttons, for the post forms. */
export function ChoiceButtons<Value extends string>({ label, options, value, onChange }: {
  label: string;
  options: readonly { value: Value; label: string }[];
  value: Value | null;
  onChange: (value: Value) => void;
}) {
  return (
    <div role="group" aria-label={label} className={`grid gap-1 ${options.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
      {options.map(option => (
        <button key={option.value} type="button" aria-pressed={value === option.value}
          className="btn btn-secondary retro-compact-control w-full min-w-0 !px-1"
          onClick={() => onChange(option.value)}>{option.label}</button>
      ))}
    </div>
  );
}
