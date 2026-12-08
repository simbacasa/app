import type { ReactNode } from "react";

export function WindowTitleBar({ label, action, tone = "default" }: { label: ReactNode; action?: ReactNode; tone?: "default" | "error" }) {
  return (
    <div className={`flex items-center justify-between gap-2 border-b px-3 py-1 text-background ${tone === "error" ? "border-delete-hover bg-delete" : "border-petrol-deep bg-petrol"}`}>
      <div className="flex min-w-0 items-center gap-2 font-retro text-xl leading-none">
        <span aria-hidden className="size-2 shrink-0 bg-gold" />
        {label}
      </div>
      {action}
    </div>
  );
}
