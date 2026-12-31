"use client";

export function PeopleCounter({ label, value, onChange, de = false }: {
  label: string;
  /** Empty until someone chooses. */
  value: string;
  onChange: (value: string) => void;
  de?: boolean;
}) {
  const count = Number(value);
  const change = (button: HTMLButtonElement, next: number) => {
    onChange(String(next));
    // Buttons send no change event of their own, and that is what clears a "Check this field" note.
    button.dispatchEvent(new Event("change", { bubbles: true }));
  };

  return (
    <div role="group" aria-label={label} data-validation-picker className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-sm font-medium">{label}</span>
      <div className="inline-flex items-center gap-1">
        <button type="button" className="btn btn-secondary min-h-11 min-w-11 !px-0"
          aria-label={de ? "Eine Person weniger" : "One fewer person"}
          disabled={count <= 1} onClick={event => change(event.currentTarget, count - 1)}>−</button>
        <output aria-live="polite" className="min-w-16 px-1 text-center text-sm tabular-nums">
          {count || (de ? "Wählen" : "Choose")}
        </output>
        <button type="button" className="btn btn-secondary min-h-11 min-w-11 !px-0"
          aria-label={de ? "Eine Person mehr" : "One more person"}
          disabled={count >= 20} onClick={event => change(event.currentTarget, count + 1)}>+</button>
      </div>
    </div>
  );
}
