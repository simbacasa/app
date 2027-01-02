import type { ReactNode } from "react";
import { PixelIcon } from "@/components/brand/v2/analog";
import { SearchFilter } from "@/components/v6/search-filter";

/** The same swap question for homes and searches. What follows a yes differs. */
export function SwapQuestion({ checked, onChange, de = false, children }: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  de?: boolean;
  children: ReactNode;
}) {
  return <div className="space-y-3">
    <SearchFilter label={de ? "Ich bin offen für einen Wohnungstausch." : "I'm open to a home swap."} checked={checked} onChange={onChange}
      icon={<PixelIcon name="swap" size={20} className="shrink-0" />} />
    {checked && children}
  </div>;
}
