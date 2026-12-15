import type { ReactNode } from "react";
import { LionSeal } from "./lion-seal";

export function WindowTitleBar({ label, action, icon, tone = "default", className = "" }: {
  label: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
  tone?: "default" | "error";
  className?: string;
}) {
  return (
    <div data-tone={tone} className={`window-title-bar flex items-center justify-between gap-2 border-b px-3 py-1 text-background ${tone === "error" ? "border-delete-hover bg-delete" : "border-petrol-deep bg-petrol"} ${className}`}>
      <div className="flex min-w-0 items-center gap-2 font-retro text-xl leading-none">
        {icon ?? (tone === "error" ? <span aria-hidden className="size-2 shrink-0 bg-gold" /> : <LionSeal size={28} />)}
        {label}
      </div>
      {action}
    </div>
  );
}
