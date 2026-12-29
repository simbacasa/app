import type { ReactNode } from "react";
import { PixelIcon } from "@/components/brand/v2/analog";

/** The same swap question for homes and searches. What follows a yes differs. */
export function SwapQuestion({ checked, onChange, de = false, children }: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  de?: boolean;
  children: ReactNode;
}) {
  return <div className="space-y-3">
    <label className="flex min-h-14 cursor-pointer items-center gap-3 border border-petrol/40 bg-paper px-3 py-2 text-petrol has-checked:bg-petrol-tint focus-within:outline-2 focus-within:outline-offset-2">
      <input suppressHydrationWarning type="checkbox" className="size-4 shrink-0" checked={checked}
        onChange={event => onChange(event.target.checked)} />
      <PixelIcon name="swap" size={20} className="shrink-0" />
      <span className="font-medium">{de ? "Ich bin offen für einen Wohnungstausch." : "I'm open to a home swap."}</span>
    </label>
    {checked && children}
  </div>;
}
