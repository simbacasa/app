import type { ReactNode } from "react";

/** A framed choice: one of several with radioName, otherwise on or off. */
export function SearchFilter({ checked, onChange, label, radioName, value, required, disabled, sentence = false, icon }: {
  radioName?: string;
  checked: boolean; onChange: (checked: boolean) => void; label: string;
  /** What a form sends for it. */
  value?: string;
  required?: boolean;
  disabled?: boolean;
  /** Whole sentences stay in the reading font. */
  sentence?: boolean;
  icon?: ReactNode;
}) {
  return (
    <label className={`${sentence ? "" : "retro-choice"} relative flex min-h-11 cursor-pointer items-center gap-2 border border-petrol bg-paper px-2.5 py-2 text-sm leading-tight text-petrol shadow-[inset_1px_1px_0_var(--color-surface),inset_-2px_-2px_0_var(--color-line-strong)] hover:bg-petrol-tint has-[:checked]:border-petrol-deep has-[:checked]:bg-petrol has-[:checked]:text-background has-[:checked]:shadow-[inset_1px_1px_0_var(--color-petrol-deep)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-petrol has-[:disabled]:cursor-default has-[:disabled]:opacity-60`}>
      <input suppressHydrationWarning type={radioName ? "radio" : "checkbox"} name={radioName} value={value} required={required} disabled={disabled} className="peer sr-only left-0 top-1/2" checked={checked}
             onChange={(event) => onChange(event.target.checked)} />
      <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center border border-current peer-checked:border-gold peer-checked:bg-gold peer-checked:text-petrol-deep">
        {checked && (
          <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" shapeRendering="crispEdges">
            <path d="M2 5h2v2h2V5h2V3h2v3H8v2H6v2H4V8H2z" />
          </svg>
        )}
      </span>
      {icon}
      {label}
    </label>
  );
}
