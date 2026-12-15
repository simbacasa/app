"use client";

export function PeopleCounter({ label, value, onChange, optional = false, de = false }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  optional?: boolean;
  de?: boolean;
}) {
  const count = Number(value);
  const minimum = optional ? 0 : 1;
  const change = (next: number) => onChange(next === 0 ? "" : String(next));

  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-sm font-medium">{label}</span>
      <div className="inline-flex items-center gap-1">
        <button type="button" className="btn btn-secondary min-h-11 min-w-11 !px-0"
          aria-label={de ? "Eine Person weniger" : "One fewer person"}
          disabled={count <= minimum} onClick={() => change(count - 1)}>−</button>
        <output aria-live="polite" className="min-w-16 px-1 text-center text-sm tabular-nums">
          {count || (de ? "Offen" : "Unspecified")}
        </output>
        <button type="button" className="btn btn-secondary min-h-11 min-w-11 !px-0"
          aria-label={de ? "Eine Person mehr" : "One more person"}
          disabled={count >= 20} onClick={() => change(count + 1)}>+</button>
      </div>
    </div>
  );
}
